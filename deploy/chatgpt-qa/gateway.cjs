const http = require('node:http');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const token = process.env.QA_MCP_TOKEN || '';
if (!/^[0-9a-f]{64}$/.test(token)) throw new Error('QA_MCP_TOKEN must be 64 hex characters');
const expected = crypto.createHash('sha256').update('Bearer ' + token).digest();
const limit = 64 * 1024;
const tools = new Set(['browser_navigate', 'browser_snapshot', 'browser_click', 'browser_type',
  'browser_press_key', 'browser_wait_for', 'browser_select_option', 'browser_hover', 'browser_close']);
const allowed = new Set((process.env.QA_ORIGINS || '').split(',').filter(Boolean).map(value => {
  const u = new URL(value);
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.origin !== value)
    throw new Error('QA_ORIGINS must contain exact HTTP origins');
  return u.origin;
}));
if (!allowed.size) throw new Error('QA_ORIGINS is required');
const rate = { start: Date.now(), count: 0 };
const server = http.createServer(async (req, res) => {
  const error = (status, message) => {
    if (!res.headersSent && !res.destroyed) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: message }));
    }
  };
  if (req.url === '/healthz' && req.method === 'GET') return error(200, 'gateway ready');
  if (req.url !== '/mcp') return error(404, 'Not found');
  const actual = crypto.createHash('sha256').update(req.headers.authorization || '').digest();
  if (!crypto.timingSafeEqual(actual, expected)) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    return error(401, 'Unauthorized');
  }
  if (req.headers.origin && req.headers.origin !== 'https://chatgpt.com') return error(403, 'Origin rejected');
  if (!['POST', 'DELETE'].includes(req.method)) return error(405, 'Method not supported');
  if (Date.now() - rate.start >= 60_000) { rate.start = Date.now(); rate.count = 0; }
  if (++rate.count > 120) return error(429, 'Rate limit exceeded');
  try {
    let body;
    if (req.method === 'POST') {
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return error(415, 'JSON required');
      if (Number(req.headers['content-length'] || 0) > limit) return error(413, 'Request too large');
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) { error(413, 'Request too large'); req.destroy(); return; }
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || Array.isArray(body) || body.jsonrpc !== '2.0' ||
          !['initialize', 'notifications/initialized', 'ping', 'tools/list', 'tools/call'].includes(body.method))
        return error(400, 'Unsupported RPC method');
      if (body.method === 'tools/call') {
        if (!tools.has(body.params?.name)) return error(403, 'Tool not permitted');
        if (body.params.name === 'browser_navigate') {
          let u;
          try { u = new URL(body.params.arguments?.url); } catch { return error(403, 'Invalid URL'); }
          if (u.username || u.password || !allowed.has(u.origin)) return error(403, 'Origin not permitted');
        }
      }
    }
    const headers = { accept: 'application/json, text/event-stream' };
    for (const name of ['content-type', 'mcp-session-id', 'mcp-protocol-version'])
      if (typeof req.headers[name] === 'string') headers[name] = req.headers[name];
    const response = await fetch('http://browser:8931/mcp', {
      method: req.method, headers, body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(60_000),
    });
    // Filter discovery as well as enforcement; never forward credentials or host headers.
    if (body?.method === 'tools/list' && response.ok) {
      const raw = await response.text();
      const eventStream = (response.headers.get('content-type') || '').includes('text/event-stream');
      const payload = JSON.parse(eventStream ? raw.split('\n').find(s => s.startsWith('data: ')).slice(6) : raw);
      if (!Array.isArray(payload.result?.tools) || payload.result.nextCursor) return error(502, 'Unexpected tool catalog');
      payload.result.tools = payload.result.tools.filter(tool => tools.has(tool.name));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(JSON.stringify(payload));
    }
    const out = { 'Cache-Control': 'no-store' };
    for (const name of ['content-type', 'mcp-session-id', 'mcp-protocol-version'])
      if (response.headers.has(name)) out[name] = response.headers.get(name);
    res.writeHead(response.status, out);
    if (response.body) await pipeline(require('node:stream').Readable.fromWeb(response.body), res);
    else res.end();
  } catch { if (!res.headersSent) error(502, 'MCP request failed'); else res.destroy(); }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.maxConnections = 32;
server.listen(8080, '0.0.0.0');

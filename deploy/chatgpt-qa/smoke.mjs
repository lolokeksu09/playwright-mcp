import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
const endpoint = 'http://127.0.0.1:18082/mcp';
const headers = { Authorization: 'Bearer ' + process.env.QA_MCP_TOKEN, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
for (let n = 0; n < 60; n++) {
  try { if ((await fetch(endpoint.replace('/mcp', '/healthz'))).ok) break; } catch {}
  await delay(1000);
}
assert.equal((await fetch(endpoint, { method: 'POST' })).status, 401);
let id = 0;
async function rpc(method, params, notify = false) {
  const r = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ jsonrpc:'2.0', ...(notify ? {} : {id:++id}), method, params }), signal: AbortSignal.timeout(70000) });
  const session = r.headers.get('mcp-session-id');
  if (session) headers['Mcp-Session-Id'] = session;
  if (notify) { assert.ok(r.ok); return; }
  assert.equal(r.status, 200);
  const text = await r.text();
  const data = JSON.parse(r.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find(s=>s.startsWith('data: ')).slice(6) : text);
  assert.equal(data.error, undefined, JSON.stringify(data.error));
  return data.result;
}
const init = await rpc('initialize', { protocolVersion:'2025-06-18', capabilities:{}, clientInfo:{name:'qa-smoke',version:'1'} });
headers['Mcp-Protocol-Version'] = init.protocolVersion;
await rpc('notifications/initialized', {}, true);
const list = await rpc('tools/list', {});
assert.ok(list.tools.some(t=>t.name==='browser_navigate'));
assert.ok(!list.tools.some(t=>t.name==='browser_run_code'));
const clickSchema = list.tools.find(t=>t.name==='browser_click')?.inputSchema;
assert.equal(clickSchema?.properties?.target?.type, 'string', 'browser_click target schema changed');
assert.ok(clickSchema.required.includes('target'), 'browser_click target must be required');
for (const [name,args] of [['browser_run_code',{}],['browser_navigate',{url:'http://169.254.169.254/'}]]) {
  const r = await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',id:99,method:'tools/call',params:{name,arguments:args}})});
  assert.equal(r.status,403);
}
const result = await rpc('tools/call',{name:'browser_navigate',arguments:{url:'http://fixture:8080/'}});
assert.notEqual(result.isError,true,JSON.stringify(result));
const snapshot = await rpc('tools/call',{name:'browser_snapshot',arguments:{}});
assert.match(JSON.stringify(snapshot),/Run check/);
const snapshotText = snapshot.content.filter(item => item.type === 'text').map(item => item.text).join('\n');
const ref = snapshotText.split('\n').find(line => /button.*Run check/.test(line))?.match(/\[ref=(e\d+)\]/)?.[1];
assert.ok(ref, 'fixture button ref missing');
const clicked = await rpc('tools/call',{name:'browser_click',arguments:{element:'Run check',target:ref}});
assert.notEqual(clicked.isError,true,JSON.stringify(clicked));
const after = await rpc('tools/call',{name:'browser_snapshot',arguments:{}});
assert.match(JSON.stringify(after),/Passed/);
console.log('QA_MCP_SMOKE_OK');

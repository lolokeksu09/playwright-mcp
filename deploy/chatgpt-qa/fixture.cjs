require('node:http').createServer((_req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>QA fixture</title><h1>QA fixture</h1><button onclick="this.textContent=\'Passed\'">Run check</button>');
}).listen(8080, '0.0.0.0');

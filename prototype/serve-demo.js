'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
if (!fs.existsSync(path.join(root,'index.html'))) throw new Error('Run npm run build first.');
const files = new Set(fs.readdirSync(root));
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.md':'text/plain'};
http.createServer((request,response) => {
  const url = new URL(request.url, 'http://127.0.0.1:4335');
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (request.method !== 'GET' || !files.has(name)) {response.writeHead(404);response.end('Not found');return;}
  response.writeHead(200, {'Content-Type':(types[path.extname(name)] || 'application/octet-stream')+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  response.end(fs.readFileSync(path.join(root,name)));
}).listen(4335,'127.0.0.1', () => console.log('FileRang Demo v1.0: http://127.0.0.1:4335/'));

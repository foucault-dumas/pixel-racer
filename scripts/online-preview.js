// Local integration preview, with temporary in-memory rooms. No cloud access.
// Run npm run build first. Binds only to loopback; NEVER used by Vercel.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { makeHandler } from '../server/handler.js';
import { memoryStore } from '../server/memory-store.js';
import { makePushHandler } from '../server/push-handler.js';
const root=path.resolve('dist');
const store=memoryStore();
const handler=makeHandler({store,secret:'local-preview-only'});
const pushHandler=makePushHandler({store,secret:'local-preview-only',config:{enabled:false}});
const headers=JSON.parse(await readFile('vercel.json','utf8')).headers[0].headers;
http.createServer(async(req,res)=>{
  for(const {key,value} of headers)res.setHeader(key,value);
  const url=new URL(req.url,'http://127.0.0.1:4173');
  if(['/api/rooms','/api/push'].includes(url.pathname)) {
    let raw='';
    for await(const chunk of req) {raw+=chunk;if(raw.length>32768){res.writeHead(413);res.end();return;}}
    req.body=raw || undefined;req.query=Object.fromEntries(url.searchParams);
    res.status=n=>{res.statusCode=n;return res;};res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
    await (url.pathname==='/api/push'?pushHandler:handler)(req,res);return;
  }
  try {
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(root+path.sep))throw new Error('path');
    const body=await readFile(file);
    res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');
    res.end(body);
  } catch {res.writeHead(404);res.end('Not found');}
}).listen(4173,'127.0.0.1',()=>process.stdout.write('Local multiplayer test: http://127.0.0.1:4173 (temporary data)\n'));

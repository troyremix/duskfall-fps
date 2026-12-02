const http=require('http'),fs=require('fs'),path=require('path');
const root=__dirname;
http.createServer((req,res)=>{
 if(req.url==='/audio-demo'&&req.method==='POST'){const chunks=[];req.on('data',c=>chunks.push(c));req.on('end',()=>{fs.writeFileSync(path.join(root,'火枪与敌人音效预览.wav'),Buffer.concat(chunks));res.writeHead(200);res.end('ok')});return}
 if(req.url==='/qa-result'&&req.method==='POST'){let body='';req.on('data',c=>body+=c);req.on('end',()=>{fs.writeFileSync(path.join(root,'qa-result.json'),body);res.writeHead(200);res.end('ok')});return}
 const name=decodeURIComponent(req.url.split('?')[0]);const file=name==='/'?path.join(root,'暮钟城.html'):path.resolve(root,'.'+name);
 if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);res.end('Not found');return}res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.js')?'text/javascript':'text/plain; charset=utf-8');res.end(data)});
}).listen(8766,'127.0.0.1',()=>console.log('Duskfall preview: http://127.0.0.1:8766'));

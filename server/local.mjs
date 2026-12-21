// Portable single-process server. Keep the database outside the public directory.
import {createServer} from 'node:http';
import {readFile,writeFile,rename,mkdir,readdir,unlink,realpath} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rooms} from './api.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url));
export async function start({port=8080,host='127.0.0.1',dir='.rooms' }={}){
 const location=resolve(dir);
 if(location===resolve(root)||location.startsWith(root))throw Error('Room storage must be outside public/');
 const publicDir=await realpath(root);
 const withinPublic=file=>file===publicDir||file.startsWith(publicDir+sep);
 await mkdir(dir,{recursive:true,mode:0o700});
 dir=await realpath(dir);
 if(withinPublic(dir))throw Error('Room storage must be outside public/');
 const path=id=>resolve(dir,id+'.json');
 let pending=Promise.resolve();
 const lock=task=>{const p=pending.then(task);pending=p.catch(()=>{});return p};
 const get=async id=>{
  try{const data=JSON.parse(await readFile(path(id),'utf8'));return {data,etag:data.seq??data.rev}}
  catch(e){if(e.code==='ENOENT')return null;throw e}
 };
 const save=async(id,data)=>{
  const tmp=path(id)+'.tmp';await writeFile(tmp,JSON.stringify(data),{mode:0o600});await rename(tmp,path(id));return true
 };
 const db={get,create:(id,data)=>lock(async()=>!(await get(id))&&save(id,data)),
  update:(id,rev,data)=>lock(async()=>(await get(id))?.etag===rev&&save(id,data))};
 const sweep=()=>lock(async()=>{
  for(const name of await readdir(dir))if(/^(?:[\w-]{12}|limit-[a-f0-9]{32})\.json$/.test(name)){
   const id=name.slice(0,-5);
   if((await get(id))?.data.expires<=Date.now())await unlink(path(id))
  }
 });
 await sweep();const timer=setInterval(()=>sweep().catch(()=>{}),3600000).unref();
 const server=createServer(async(req,res)=>{
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/api/rooms'){
    const opts={method:req.method,headers:req.headers};
    if(req.method==='POST'){
     let n=0,parts=[];
     for await(const chunk of req){n+=chunk.length;if(n>150000){res.writeHead(413).end();return}parts.push(chunk)}
     opts.body=Buffer.concat(parts)
    }
    const response=await rooms(new Request(url,opts),db,req.socket.remoteAddress);
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return
   }
   if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
   const file=resolve(root,url.pathname==='/'?'index.html':'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(root)||file.includes('\0'))return res.writeHead(403).end();
   const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.bin':'application/octet-stream'}[extname(file)];
   if(!type)return res.writeHead(404).end();
   const resolved=await realpath(file);
   if(!withinPublic(resolved)||extname(resolved)!==extname(file))return res.writeHead(403).end();
   const bytes=await readFile(resolved);
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:bytes)
  }catch{res.writeHead(404).end()}
 });
 server.on('close',()=>clearInterval(timer));
 await new Promise((ok,fail)=>server.once('error',fail).listen(port,host,ok));return server
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const server=await start({dir:process.env.GRIDLINE_ROOM_DIR||".rooms",host:process.env.HOST||'127.0.0.1',port:Number(process.env.PORT||8080)});
 console.log('Gridline listening on port',server.address().port)
}

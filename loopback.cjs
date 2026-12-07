'use strict';
const http=require('node:http');
if(process.env.SAINSI_DESKTOP_MODE!=='1')throw new Error('Standalone mode required.');
const origin=new URL(process.env.APP_ORIGIN);
if(origin.protocol!=='http:'||origin.hostname!=='localhost'||!origin.port)throw new Error('Invalid loopback origin.');
const original=http.Server.prototype.emit;
http.Server.prototype.emit=function(event,...args){
 if(event==='request'){
  const [req,res]=args;
  if(req.headers.host!==origin.host||
    (!['GET','HEAD','OPTIONS'].includes(req.method)&&req.headers.origin!==origin.origin)){
   res.writeHead(403,{'Cache-Control':'no-store'});res.end('Use the local app address from its Start menu shortcut.');return true;
  }
 }
 return original.call(this,event,...args);
};
const fetchImpl=globalThis.fetch;
globalThis.fetch=function(input,init){
 const url=new URL(input instanceof Request?input.url:input);
 if(url.origin!==origin.origin)return Promise.reject(new Error('Network calls are disabled in Sainsi Partner Hub Local.'));
 return fetchImpl(input,{...init,redirect:'error'});
};
function shutdown(){process.emit('SIGTERM');}
process.on('message',message=>{if(message==='sainsi-stop')shutdown();});
process.on('disconnect',shutdown);

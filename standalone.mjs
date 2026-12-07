import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile,open,unlink,appendFile} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {createClient} from '@libsql/client';

const interactive=!process.argv.includes('--no-browser');
const here=dirname(fileURLToPath(import.meta.url));
const folder=resolve(process.env.SAINSI_DESKTOP_DATA||join(process.env.LOCALAPPDATA||here,'SainsiPartnerHubLocalData'));
await mkdir(folder,{recursive:true,mode:0o700});
const lockPath=join(folder,'hub.lock'),urlPath=join(folder,'control.url');
const urlPattern=/^http:\/\/localhost:[0-9]{1,5}\/\?key=[a-f0-9]{64}$/;
const messages=join(folder,'startup.log');
function browser(url){
 if(!urlPattern.test(url))throw Error('Unexpected local launcher address.');
 if(!interactive){console.log('SAINSI_CONTROL_URL='+url);return;}
 if(process.platform!=='win32')return;
 const opener=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'});
 opener.on('error',()=>{});opener.unref();
}
let lock;
for (let attempt=0; attempt<2; attempt++){
 try{lock=await open(lockPath,'wx',0o600);break;}
 catch(error){
  if(error.code!=='EEXIST')throw error;
  const old=await readFile(urlPath,'utf8').catch(()=>null);
  if(old&&urlPattern.test(old)){
   try{
    const r=await fetch(old,{signal:AbortSignal.timeout(1000),redirect:'error'});
    if(r.ok&&r.headers.get('x-sainsi-control')==='local') {browser(old);process.exit(0);}
   }catch{}
  }
  const pid=Number(await readFile(lockPath,'utf8').catch(()=>0));
  if(!Number.isSafeInteger(pid)||pid<1)throw Error('The local app is starting. Try again shortly.');
  try{process.kill(pid,0);throw Error('The local app is starting or stopping. Try again shortly.');}
  catch(check){if(check.code!=='ESRCH')throw check;}
  await unlink(lockPath).catch(()=>{});
  await unlink(urlPath).catch(()=>{});
 }
}
if(!lock)throw Error('Cannot open the local app lock.');
await lock.writeFile(String(process.pid));await lock.close();

const key=randomBytes(32).toString('hex'),controlKey=randomBytes(32).toString('hex');
const storage=join(folder,'uploads');
const dbURL=pathToFileURL(join(folder,'hub.db')).href;
await mkdir(storage,{recursive:true,mode:0o700});
const migrationEnv={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,LOCALAPPDATA:process.env.LOCALAPPDATA,
 NODE_ENV:'development',SAINSI_LOCAL_TEST:'1',DATABASE_URL:dbURL};
const listen=fn=>new Promise((accept,reject)=>{
 const s=createServer(fn);s.once('error',reject);s.listen(0,'127.0.0.1',()=>accept(s));
});
let hub,guide,hubExit,db,origin,controlOrigin,controlURL,stopping=false,ready=false,exiting=false;
const clearFiles=async()=>Promise.all([unlink(lockPath).catch(()=>{}),unlink(urlPath).catch(()=>{})]);
const dispose=async(code=0)=>{
 if(exiting)return;exiting=true;
 db?.close();guide?.close();
 await clearFiles();
 process.exit(code);
};
async function stopHub(){
 if(stopping)return false;
 stopping=true;ready=false;
 if(!hub)return true;
 if(hub.exitCode===null&&hub.signalCode===null&&hub.connected)hub.send('sainsi-stop',()=>{});
 const outcome=await Promise.race([hubExit.then(()=>true),delay(12_000,false,{ref:false})]);
 if(!outcome&&hub.exitCode===null&&hub.signalCode===null){hub.kill();await hubExit;}
 return outcome;
}
process.once('SIGINT',()=>void stopHub().then(ok=>dispose(ok?0:1)));
process.once('SIGTERM',()=>void stopHub().then(ok=>dispose(ok?0:1)));
function page(title,contents){
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{font:17px system-ui;background:#172142;color:#172142;margin:0;padding:22px}main{max-width:650px;margin:5vh auto;background:#f5f7ff;padding:26px;border-radius:20px}h1{margin:.4em 0}p{line-height:1.55}a{color:#26346d}a.primary,button{display:inline-block;background:#26346d;color:white;padding:13px 19px;border:none;border-radius:9px;font:inherit;font-weight:700;text-decoration:none}form{margin-top:20px}code{overflow-wrap:anywhere}</style><main><b>SAINSI · THIS COMPUTER ONLY</b><h1>'+title+'</h1>'+contents+'</main></html>';
}
try{
 const m=spawnSync(process.execPath,[join(here,'scripts/migrate-chajio.mjs')],{cwd:here,env:migrationEnv,encoding:'utf8',windowsHide:true});
 if(m.status!==0)throw Error('Local database migration did not complete.');
 db=createClient({url:dbURL});
 const lease=await listen((_,res)=>res.end());const port=lease.address().port;await new Promise(r=>lease.close(r));
 origin='http://localhost:'+port;
 guide=await listen(async(req,res)=>{
  if(req.headers.host!==new URL(controlOrigin).host){res.writeHead(403);res.end();return;}
  const u=new URL(req.url,controlOrigin);
  if(u.pathname!=='/'||u.searchParams.get('key')!==controlKey){res.writeHead(404);res.end();return;}
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Sainsi-Control','local');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  if(req.method==='POST'){
   if(req.headers.origin!==controlOrigin||stopping){res.writeHead(403);res.end();return;}
   const ok=await stopHub();
   await clearFiles();
   res.end(page(ok?'Partner Hub stopped':'Partner Hub had to stop forcefully',ok
    ?'<p>The app is closed. You can now copy the full <code>SainsiPartnerHubLocalData</code> folder from <code>%LOCALAPPDATA%</code>. Protect the copy with restricted access and encryption.</p><p>To restore, stop the app, retain a separate copy of its existing folder, and replace the whole folder with the backup before reopening.</p>'
    :'<p>Do not use this stop for a routine backup. Reopen the app, check the records, and stop it again before copying the data folder.</p>'));
   setTimeout(()=>void dispose(ok?0:1),500);return;
  }
  if(req.method!=='GET'){res.writeHead(405);res.end();return;}
  if(!ready){res.writeHead(503);res.end(page('Partner Hub is starting','<p>Try reopening from the Start menu in a moment.</p>'));return;}
  try{
   const owner=await db.execute({sql:'SELECT email FROM desktop_credentials WHERE email=?',args:['owner@this-computer.invalid']});
   const path=owner.rows.length?'/login':'/desktop-setup?key='+key;
   res.end(page('Sainsi Partner Hub','<p>Open your own workspace on this computer. Its database and uploads stay here. Nothing syncs to ChatGPT, the hosted Partner Hub, or the customer website.</p><p><a class="primary" href="'+origin+path+'">'+(owner.rows.length?'Open Partner Hub':'Set up owner account')+'</a></p><p>Before backing up or uninstalling, sign users out, finish pending edits, and stop the app from this tab.</p><form method="post"><button>Stop app for backup</button></form>'));
  }catch{res.writeHead(503);res.end(page('Workspace unavailable','<p>Close and reopen the app from the Start menu.</p>'));}
 });
 controlOrigin='http://localhost:'+guide.address().port;
 controlURL=controlOrigin+'/?key='+controlKey;
 const environment={...migrationEnv,NODE_ENV:'production',SAINSI_LOCAL_TEST:'0',
  HOSTNAME:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin,SAINSI_DESKTOP_MODE:'1',
  SAINSI_SETUP_KEY:key,SAINSI_DESKTOP_STORAGE:storage,SAINSI_DESKTOP_CONTROL_URL:controlURL,
  ADMIN_EMAIL:'owner@this-computer.invalid',NEXT_TELEMETRY_DISABLED:'1'};
 hub=spawn(process.execPath,['--require',join(here,'loopback.cjs'),join(here,'server.js')],{cwd:here,env:environment,windowsHide:true,stdio:interactive?['ignore','ignore','ignore','ipc']:['inherit','inherit','inherit','ipc']});
 hubExit=new Promise(r=>hub.once('exit',r));
 hub.on('error',()=>{if(!stopping)void dispose(1);});
 hub.once('exit',code=>{if(!stopping)void dispose(code??1);});
 for(let i=0;i<75;i++){
  try{if((await fetch(origin+'/api/health',{signal:AbortSignal.timeout(600),redirect:'error'})).ok){ready=true;break;}}catch{}
  await delay(200);
 }
 if(!ready)throw Error('Partner Hub did not start.');
 await writeFile(urlPath,controlURL,{mode:0o600});
 browser(controlURL);
}catch(error){
 await appendFile(messages,new Date().toISOString()+' '+error.message+'\n',{mode:0o600}).catch(()=>{});
 console.error(error.message);
 await stopHub();await dispose(1);
}

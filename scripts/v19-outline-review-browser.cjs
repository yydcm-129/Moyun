'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const option=name=>{const index=process.argv.indexOf(name);return index<0?'':process.argv[index+1]||'';};
let port=0,cdp=0,base=option('--url');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hasExited=child=>child&&((child.exitCode!==null&&child.exitCode!==undefined)||(child.signalCode!==null&&child.signalCode!==undefined));
function waitForChildExit(child,timeout){
  if(hasExited(child))return Promise.resolve(true);
  return new Promise(resolve=>{
    let timer;
    const finish=exited=>{clearTimeout(timer);child.removeListener('exit',onExit);child.removeListener('close',onExit);child.removeListener('error',onError);resolve(exited);};
    const onExit=()=>finish(true),onError=()=>finish(true);
    child.once('exit',onExit);child.once('close',onExit);child.once('error',onError);
    timer=setTimeout(()=>finish(hasExited(child)),timeout);
  });
}
function killWindowsProcessTree(pid){
  return new Promise((resolve,reject)=>{
    const killer=spawn('taskkill',['/PID',String(pid),'/T','/F'],{stdio:'ignore',windowsHide:true});
    killer.once('error',reject);
    killer.once('close',code=>code===0?resolve():reject(Error('taskkill exited with code '+code)));
  });
}
async function cleanupBrowserRun({client,edge,server,profile,platform=process.platform,killTree=killWindowsProcessTree,removeProfile=target=>fs.rmSync(target,{recursive:true,force:true,maxRetries:4,retryDelay:250}),logger=console,graceMs=2500,exitMs=3000,retryDelays=[150,300,600,1000,1500],sleep=wait}={}){
  if(client){let timer;try{await Promise.race([client.send('Browser.close').catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,1000);})]);}catch{}clearTimeout(timer);try{client.ws.close();}catch{}}
  if(edge&&!hasExited(edge)){
    if(client)await waitForChildExit(edge,graceMs);
    if(!hasExited(edge)){
      if(platform==='win32'){try{await killTree(edge.pid);}catch(error){logger.warn('Could not stop Edge process tree:',error.message);}}
      if(!hasExited(edge))try{edge.kill('SIGKILL');}catch{}
      await waitForChildExit(edge,exitMs);
    }
  }
  if(server?.listening)await new Promise(resolve=>{server.close(()=>resolve());server.closeAllConnections?.();});
  if(!profile)return null;
  let lastError;
  for(let attempt=0;attempt<=retryDelays.length;attempt++){
    try{removeProfile(profile);if(!fs.existsSync(profile))return null;throw Error('directory still exists after removal');}
    catch(error){lastError=error;if(attempt<retryDelays.length)await sleep(retryDelays[attempt]);}
  }
  logger.error('Failed to remove temporary Edge profile '+profile+': '+(lastError?.message||lastError));
  return lastError||Error('temporary Edge profile was not removed');
}
async function main(){
  let server,profile,edge,c;
  try{
  server=http.createServer((req,res)=>{const pathname=new URL(req.url,base).pathname;const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(error,data)=>{res.writeHead(error?404:200,{'content-type':({'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});res.end(error?'':data);});});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);port=server.address().port;if(!base)base='http://127.0.0.1:'+port+'/index.html';resolve();});});
  profile=fs.mkdtempSync(path.join(os.tmpdir(),'moyun-v19-outline-'));
  const edgePath=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(file=>fs.existsSync(file));
  if(!edgePath)throw Error('未找到本机 Edge');
  edge=spawn(edgePath,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',...(option('--proxy')?['--proxy-server='+option('--proxy')]:[]),'about:blank'],{stdio:'ignore',windowsHide:true});
    for(let i=0;i<100;i++){try{cdp=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0]);if(cdp&&(await fetch('http://127.0.0.1:'+cdp+'/json/version')).ok)break;}catch{}await wait(100);}
    if(!cdp)throw Error('隔离 Edge 未创建独立 DevTools 端口');
    c=await require('./v16-r2-browser-session.cjs').connect(cdp,base);
    await c.send('Emulation.setFocusEmulationEnabled',{enabled:true});
    await c.send('Page.bringToFront');
    await c.navigate();
    await c.ev(()=>{window.__s=document.querySelector('#app').__vue_app__._instance.proxy.$.setupState;});
    if(process.argv.includes('--ai-input-retention')){await require('./v19-ai-input-retention-browser.cj
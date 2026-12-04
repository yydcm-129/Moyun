'use strict';
// 复用隔离 Edge runner；只核对部署文件和页面操作，不发送模型请求。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
module.exports=async function(c){
 const root=path.resolve(__dirname,'..'),url=await c.ev(()=>location.href),label=new URL(url).hostname==='127.0.0.1'?'local':'live';
 const out=path.join(root,'.ui-check/release-smoke',label);fs.mkdirSync(out,{recursive:true});
 const results=[];let passed=false;
 async function check(name,run){try{const data=await run();results.push({name,ok:true,data});console.log('PASS',name,JSON.stringify(data));}catch(error){results.push({name,ok:false,error:String(error)});throw error;}}
 // 弹窗缩放动画未结束时，44px 会被量成 43.99997px；等实际动画结束，不放宽尺寸断言。
  const settleModal=selector=>c.settleAnimations(selector);
 async function click(selector){await settleModal(selector);const p=await c.ev(selector=>{const node=document.querySelector(selector);if(!node)throw Error('找不到 '+selector);node.scrollIntoView({block:'nearest',behavior:'instant'});const r=node.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,height:r.height,hit:node.contains(document.elementFromPoint(x,y))};},selector);assert.ok(p.hit,selector+' 被遮挡 '+JSON.stringify(p));assert.ok(p.height>=44,selector+' 点击高度不足 '+JSON.stringify(p));await c.send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await c.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});await c.delay(350);return p;}
 async function shot(name){const image=await c.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.data,'base64'));}
 async function search(query){await c.ev(async query=>{const input=document.querySelector('[data-settings-search-area] input');input.focus();input.value=query;input.dispatchEvent(new Event('input',{bubbles:true}));await Vue.nextTick();},query);}
 // 先离开页面再重新打开，保证读取的是新文档，不沿用上次 Vue 实例。
 async function reload(){await c.send('Page.navigate',{url:'about:blank'});for(let i=0;i<100;i++){if(await c.ev(()=>location.href==='about:blank'))break;await c.delay(100);}await c.send('Page.navigate',{url});for(let i=0;i<300;i++){try{if(await c.ev(url=>location.href===url&&typeof window.__moyunReadyAt==='number',url)){await c.ready();await c.delay(600);return;}}catch{}await c.delay(200);}throw Error('新文档未完成初始化');}
 try{
  await c.send('Emulation.setFocusEmulationEnabled',{enabled:true});await c.send('Page.bringToFront');await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});
  await check('部署入口和全部启动文件与对应发布基准逐字节一致',async()=>{
   const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
   const files=['index.html',...[...html.matchAll(/<(?:script|link) [^>]*?(?:src|href)="([^"]+)"/g)].map(x=>x[1])];
   assert.ok(files.length>=6,'没有收集到全部启动资源');
   const rows=[];for(const file of files){try{const timeout=file.includes('assets/js/moyun.js')?360000:60000,response=await fetch(new URL(file,url),{cache:'no-store',signal:AbortSignal.timeout(timeout)}),bytes=Buffer.from(await response.arrayBuffer());rows.push({file,status:response.status,bytes:bytes.byteLength,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});}catch(error){throw Error('启动资源读取失败：'+file+'：'+error.name+' '+error.message);}}
   for(const row of rows){
    assert.equal(row.status,200,row.file);const file=row.file.split('?')[0].replace(/^[.][/]/,''),local=fs.readFileSync(path.join(root,file));
    // Windows 提交时会标准化换行；线上必须逐字节匹配 Git 中真正发布的文件。
    const bytes=label==='local'?local:execFileSync('git',['show','HEAD:'+file],{cwd:root,maxBuffer:8*1024*1024});
    if(label==='live')assert.equal(local.toString().replaceAll(String.fromCharCode(13),''),bytes.toString().replaceAll(String.fromCharCode(13),''),file+' 存在尚未提交的内容变化');
    assert.equal(row.sha256,crypto.createHash('sha256').update(bytes).digest('hex'),row.file+' 不是当前发布基准');
   }return{baseline:label==='local'?'工作目录原始字节':'Git HEAD 发布原始字节',files:rows};
  });
  // 最新文件已逐字节核对；后续按正常缓存刷新，reload 仍验证新文档完成初始化。
  await c.send('Network.setCacheDisabled',{cacheDisabled:false});
  await check('页面品牌图标实际解码成功',async()=>{const images=await c.ev(()=>[...document.querySelectorAll('img[src*="favicon"]')].map(node=>({src:node.getAttribute('src'),loaded:node.complete&&node.naturalWidth>0})));assert.ok(images.length);asse
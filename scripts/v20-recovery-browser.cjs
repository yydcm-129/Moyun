'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
// Install before the app's fetch logger, so a synthetic failure exercises the real export path.
function installFixture(){
 const real=window.fetch.bind(window);
 window.calls=[];
 window.fetch=async (input,opts={})=>{
  const url=new URL(input.url||input,location.href);
  if(url.origin===location.origin)return real(input,opts);
  if(url.origin==='https://sta1n.ai'){
   const body=JSON.parse(opts.body);
   window.station={path:url.pathname,model:body.model,stream:body.stream,content:body.messages[0].content,auth:opts.headers.Authorization==='Bearer fixture-image'};
   return Response.json({choices:[{message:{content:'![image](https://file.invalid/art.png)'}}]});
  }
  if(url.origin==='https://file.invalid'){
   station.forwarded=new Headers(opts.headers).has('authorization');
   const canvas=document.createElement('canvas');canvas.width=180;canvas.height=120;
   return new Response(await new Promise(resolve=>canvas.toBlob(resolve)));
  }
  if(url.hostname!=='recovery.invalid')throw Error('意外外联');
  const body=JSON.parse(opts.body||'{}');
  calls.push({path:url.pathname,model:body.model,stream:body.stream,auth:opts.headers.Authorization==='Bearer fixture-key'});
  if(url.pathname.endsWith('/models'))return Response.json({data:[{id:'image-demo'},{id:'chat'}]});
  if(url.pathname.endsWith('/images/generations')){
   const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;canvas.getContext('2d').fillRect(20,20,80,80);
   return Response.json({data:[{b64_json:canvas.toDataURL().split(',')[1]}]});
  }
  const text='雨又落了下来。她转身走进小巷，沿着旧墙寻找来信。'.repeat(250).slice(0,4800);
  const frame=JSON.stringify({choices:[{delta:{content:text}}],timings:{thinking_ms:148}});
  if(window.mode==='json')return Response.json({choices:[{message:{content:'她从墙角摸出旧信，字迹还没有被雨水冲掉。'.repeat(12)+'\n---剧情摘要---\n她走进小巷寻找来信。'},finish_reason:'stop'}]});
  const raw=': heartbeat\r\nid: 8\r\ndata: '+frame+'\n\ndata: {broken}\n\ndata: [DONE]\n\n';
  return new Response(raw,{headers:{'content-type':'text/event-stream'}});
 };
}
module.exports=async function(c){
 const evidence=[],out=path.join(__dirname,'../.ui-check/v20-recovery');fs.mkdirSync(out,{recursive:true});
 const pass=(name,result)=>{console.log(name,result);evidence.push({name,result});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(evidence,null,2));};
 await c.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+installFixture.toString()+')()'});
 const reload=async()=>{await c.navigate();await c.ev(()=>{window.__s=document.querySelector('#app').__vue_app__._instance.proxy.$.setupState;});};
 await reload();
 await c.ev(()=>{
  const s=__s;s.books.push({id:'recovery',novel:{title:'隔离样书',outline:'小巷寻信'},chapters:[],characters:[]});s.loadBook('recovery');
  const p=s.createConnectionProfile({name:'本地演练',templateId:'openai-compatible',baseUrl:'https://recovery.invalid/v1',defaultModel:'chat',apiKey:'fixture-key',lastTest:{status:'ok'}});if(!p.ok)throw Error(p.reason);
  s.connectionCenter.defaultProfileId=p.profile.id;s.connectionCenter.moduleRoutes={};s.modPacks.forEach(m=>m.enabled=false);
  Object.assign(s.settings,{streamEnabled:true,secondRoundSupplementEnabled:false,thirdRoundSupplementEnabled:false,enableReviewer:false,enableThinking:false,commentInline:false,autoTimelineSupplement:false,preventTruncation:false,geminiTestInput:false,waitIndefinitely:true});
  s.memoryLibrary.settings.autoSummarize=false;s.memoryLibrary.settings.enabled=false;s.nsfwSettings.enabled=false;s.priorityEnabled=false;s.wordCountTarget=4800;s.nextChapterPrompt='寻找来信';s.startGeneration({count:1});
 });
 const settle=async()=>{for(let i=0;i<150;i++){await c.delay(100);if(await c.ev(()=>calls.length>0&&!__s.isGenerating))return;}throw Error(await c.ev(()=>JSON.stringify({calls,msg:__s.toast.message,errors:__s.errorLogEntries})).catch(()=>''));};
 await settle();
 const report=await c.ev(async()=>{
  const rows=await ErrorLog.list(),app=rows.find(r=>r.kind==='APP'&&r.traceId),logs=(await ErrorLog.exportRows([app?.code])).logs;
  return {requests:calls,partial:__s.interruptedContent.length,chapters:__s.chapters.length,toast:__s.toast.message,writing:app?.writing,linked:logs.map(r=>r.kind),safe:!JSON.stringify(logs).includes('fixture-key')};
 });
 pass('同包损坏与关联导出',report);assert.equal(report.partial,4800);assert.equal(report.requests.length,1);assert.equal(report.chapters,0);assert.equal(report.writing.received,4800);assert.equal(report.writing.thinking,148);assert(report.writing.saved&&report.safe);assert.deepEqual(report.linked,['APP','API']);
 for(const width of [1280,1024,390,320]){
  await c.send('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:width<768});await c.delay(160);
  const data=await c.ev(async()=>{const card=document.querySelector('.interrupted-draft-actions');card?.scrollIntoView({block:'center',behavior:'instant'});await new Promise(resolve=>setTimeout(resolve,400));return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,buttons:[...card.querySelectorAll('button')].filter(b=>b.offsetHeight).map(b=>{const r=b.getBoundingClientRect();return {name:b.innerText,y:r.y,h:r.height,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}})}});
  pass('中断操作 '+width,data);assert(!data.overflow&&['保存为章节','重新生成','继续生成'].every(name=>data.buttons.some(b=>b.name===name&&b.h>=44&&b.hit)));
 }
 await reload();
 const branch=await c.ev(async()=>{const s=__s,original=s.interruptedContent;s.branchList.push({id:'side',name:'支线',parentId:'main',forkIndex:0});s.switchBranch('side');const blank=s.interruptedContent;s.switchBranch('main');return [original.length,blank.length,s.interruptedContent===original];});
 pass('刷新和切换分支',branch);assert.deepEqual(branch,[4800,0,true]);
 await c.ev(async()=>{const s=__s;await s.setConnectionStreaming(s.connectionCenter.defaultProfileId,false);window.mode='json';s.continueGeneration();});await settle();
 const continuation=await c.ev(()=>({calls,toast:__s.toast.message,length:__s.chapters.at(-1)?.content?.length,timing:{...__s.lastWritingUsage?.timing}}));pass('记住单连接非流式并续写',continuation);assert.equal(continuation.calls[0].stream,false);assert(continuation.length>4800);
 const image=await c.ev(async()=>{const s=__s;s.imageGenKey='';s.imageSite.profileId=s.connectionCenter.defaultProfileId;s.selectImageSite();await s.listImageModels();s.imageSite.model=s.imageModels[0];s.coverPromptTags='a lake';await s.generateCoverFromTags();return {models:[...s.imageModels],calls:calls.slice(-2),cover:s.coverImage?.slice(0,22),msg:s.toast.message};});
 pass('站点模型与回图',image);assert.deepEqual(image.models,['image-demo']);assert(image.calls.every(item=>item.auth));assert.equal(image.cover,'data:image/png;base64,');assert.deepEqual(c.errors,[]);
 const station=await c.ev(async()=>{
  const s=__s,p=s.createConnectionProfile({name:'生图专用',templateId:'openai-compatible',baseUrl:'https://sta1n.ai/v1',defaultModel:'nai-diffusion-4-5-full:k_euler',apiKey:'fixture-image'});
  s.imageSite.profileId=p.profile.id;s.selectImageSite();s.imageSite.model=p.profile.defaultModel;
  Object.assign(s.getActiveProfile(),{artist:'水彩',scale:5.5,cfg:0,neg:'文字'});
  s.coverPromptTags='山湖';await s.generateCoverFromTags();
  const picture=new Image();picture.src=s.coverImage;await picture.decode();
  return {...window.station,width:picture.width,height:picture.height};
 });
 pass('六行参数与跨站取图不转发密钥',station);
 assert.deepEqual(station,{path:'/v1/chat/completions',model:'nai-diffusion-4-5-full:k_euler',stream:false,auth:true,forwarded:false,width:180,height:120,
  content:'提示词:山湖\n画师串:水彩\n尺寸:横图\n提示词引导值:5.5\n缩放引导值:0\n负面提示词:文字'});
 assert.deepEqual(c.errors,[]);
};

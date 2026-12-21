'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function(c){
 const out=path.join(__dirname,'../.ui-check/v20-writing-performance');fs.mkdirSync(out,{recursive:true});const results=[];let defaultsComparison,passed=false;
 await c.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+function(){
  const original=window.fetch;window.__perf={calls:[],puts:[],longTasks:[]};
  const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){const t=performance.now();const r=put.apply(this,args);__perf.puts.push({database:this.transaction.db.name,ms:performance.now()-t});return r;};
  try{new PerformanceObserver(list=>__perf.longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true})}catch{}
  window.fetch=async function(url,init){
   if(!String(url).startsWith('https://perf.invalid/'))return original.call(this,url,init);
   const body=JSON.parse(init.body),r={sent:performance.now(),body,bytes:new TextEncoder().encode(init.body).length,first:null,last:null};__perf.calls.push(r);
   const text='雨夜归舟\n\n'+'船夫递来船票，主角沿码头逐户问询，终于辨认出旧日留下的线索。'.repeat(100)+'\n\n---剧情摘要---\n主角在雨夜从船夫手中接到船票，随后在码头问询，辨认出旧日线索。';
   const count=__perf.chunks||100,step=Math.ceil(text.length/count);let offset=0,timer;
   return new Response(new ReadableStream({start(s){
    const send=()=>{if(init.signal.aborted)return;const chunk=text.slice(offset,offset+=step);if(r.first===null)r.first=performance.now();s.enqueue(new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{content:chunk}}]})+'\n\n'));
     if(offset>=text.length){r.last=performance.now();s.enqueue(new TextEncoder().encode('data: '+JSON.stringify({choices:[{delta:{},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n'));s.close();return;}timer=setTimeout(send,1);};timer=setTimeout(send,40);
    init.signal.addEventListener('abort',()=>{clearTimeout(timer);try{s.error(init.signal.reason)}catch{}},{once:true});
   },cancel(){clearTimeout(timer)}}),{headers:{'content-type':'text/event-stream'}});
  };
 }.toString()+')();'});
 await c.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,mobile:false,deviceScaleFactor:1});await c.navigate();
 await c.ev(()=>{window.__s=document.querySelector('#app').__vue_app__._instance.proxy.$.setupState;const s=__s;s.books.push({id:'perf-book',novel:{title:'性能合成书',outline:'主角循着船票查明码头旧事。'},chapters:[],characters:[]});s.loadBook('perf-book');__perf.defaultPresetStates=s.promptPresets.map(p=>({id:p.id,enabled:p.enabled}));s.modPacks.forEach(x=>x.enabled=false);s.promptPresets.forEach(x=>x.enabled=false);s.presets.forEach(x=>x.enabled=false);s.nsfwSettings.enabled=false;s.memoryLibrary.settings.enabled=false;s.memoryLibrary.settings.autoSummarize=false;Object.assign(s.settings,{waitIndefinitely:false,noOutputTimeoutSec:45,streamEnabled:true,enableReviewer:false,enableThinking:false,secondRoundSupplementEnabled:false,thirdRoundSupplementEnabled:false,autoTimelineSupplement:false,geminiTestInput:false,preventTruncation:false});const p=s.createConnectionProfile({name:'性能本地模拟',templateId:'openai-compatible',baseUrl:'https://perf.invalid/v1',apiKey:'test-only',defaultModel:'fixture-writing',lastTest:{status:'ok'}});if(!p.ok)throw Error(p.reason);s.connectionCenter.defaultProfileId=p.profile.id;s.connectionCenter.moduleRoutes={};s.wordCountTarget=2500;s.generateCount=1;s.priorityEnabled=false;});
 try{
  const cases=[...[6,200].flatMap(n=>[100,1000].map(chunks=>({n,chunks,chapterChars:5000,mode:'default'}))),...[{n:3,chapterChars:5000},{n:20,chapterChars:6000},{n:20,chapterChars:60000}].map(row=>({...row,chunks:100,mode:'full-input'}))];
  for(const {n,chunks,mode,chapterChars} of cases)for(let sample=0;sample<3;sample++){
   const result=await c.ev(async({n,chunks,mode,chapterChars})=>{
    const s=__s,p=__perf;
    Object.assign(s.settings,{contextFullChapters:mode==='full-input'?n:3,contextUseContextLimit:mode!=='full-input',contextHistoryCharLimit:mode==='full-input'?n*chapterChars+10000:15000,contextUseChapterSummaries:mode!=='full-input'});
    s.chapters=Array.from({length:n},(_,i)=>({id:'perf-'+i,branchId:'main',title:'旧章'+(i+1),content:('第'+(i+1)+'章。主角在码头寻找船夫，旧线索带来新的疑问。').repeat(Math.ceil(chapterChars/20)).slice(0,chapterChars),summary:'主角在码头寻找船夫，旧线索带来新的疑问。'.repeat(10),isExpanded:false}));
    s.nextChapterPrompt='主角根据船票找到下一个证人，只推进本章调查。';s.isInterrupted=false;s.interruptedContent='';
    await s.saveDataNow('性能合成书准备');p.calls=[];p.puts=[];p.longTasks=[];p.chunks=chunks;const started=performance.now();let displayed=null;
    const poll=setInterval(()=>{if(displayed===null&&s.streamContent.includes('雨夜归舟'))displayed=performance.now()},5);
    try{await s.startGeneration({count:1});const limit=performance.now()+30000;while(s.isGenerating&&performance.now()<limit)await new Promise(r=>setTimeout(r,10));if(s.isGenerating)throw Error('生成未在30秒内完成');}finally{clearInterval(poll)}
    const finished=performance.now(),r=p.calls[0],messages=r?.body.messages||[],history=messages.filter(x=>String(x.content).includes('旧章')).map(x=>x.content).join('\n');
    return{chapters:n,inputChars:n*chapterChars,chunks,saved:s.chapters.length===n+1,calls:p.calls.length,prepareMs:r?.sent-started,firstTextMs:r?.first-r?.sent,displayLagMs:displayed===null?null:displayed-r?.first,afterStreamMs:finished-r?.last,totalMs:finished-started,requestBytes:r?.bytes,promptChars:messages.reduce((a,x)=>a+String(x.content).length,0),historyChars:history.length,maxTokens:r?.body.max_tokens,putMs:p.puts.reduce((a,x)=>a+x.ms,0),longTaskMax:Math.max(0,...p.longTasks),longTasks:p.longTasks.length,outputChars:s.chapters.at(-1)?.content.length};
   },{n,chunks,mode,chapterChars});
   assert(result.saved,'必须成功保存合成章');assert.equal(result.calls,1,'完整正常响应不能重复发请求');assert(result.prepareMs<10000&&result.totalMs<20000,'合成书不得出现分钟级客户端延迟');assert(result.displayLagMs!==null&&result.displayLagMs<1500,'正文应增量显示');
   if(mode==='full-input')assert(result.historyChars>=n*chapterChars,'大输入必须实际进入请求，不能只用书库大小代替');
   results.push({...result,mode,sample});console.log('PASS 性能',JSON.stringify(results.at(-1)));
  }
  await c.ev(()=>Object.assign(__s.settings,{contextFullChapters:3,contextUseContextLimit:true,contextHistoryCharLimit:15000,contextUseChapterSummaries:true}));
  defaultsComparison=await c.ev(()=>{const s=__s;s.promptPresets.forEach(p=>{p.enabled=__perf.defaultPresetStates.find(d=>d.id===p.id)?.enabled!==false});const oldEnabled=new Set(['rp2','rp3','rp4','rp_antirepeat','rp6','rp_anti_number_immersion']);const measure=enabled=>{s.presets.forEach(p=>p.enabled=enabled&&oldEnabled.has(p.id));s.refreshPromptPreview();const rows=s.promptPreviewMessages.map(p=>({role:p.role,content:p.content})),keys=rows.filter(x=>x.content.length>100).map(x=>x.role+'\n'+x.content),lines=rows.flatMap(x=>x.content.split(String.fromCharCode(10))).map(x=>x.trim()).filter(x=>x.length>=40),seen=new Set();let duplicateInstructionChars=0;for(const line of lines){if(seen.has(line))duplicateInstructionChars+=line.length;else seen.add(line)}return{duplicateInstructionChars,promptChars:rows.reduce((n,x)=>n+x.content.length,0),messageCount:rows.length,duplicateLongMessages:keys.length-new Set(keys).size}};return{old:measure(true),current:measure(false)}});
  assert(defaultsComparison.old.promptChars>defaultsComparison.current.promptChars);assert.equal(defaultsComparison.current.duplicateLongMessages,0);console.log('PASS 新默认减少提示词且无重复长消息',JSON.stringify(defaultsComparison));
  assert.deepEqual(c.errors,[]);passed=true;
 }finally{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({mock:true,passed,viewports:[{width:1280,height:800}],results,defaultsComparison,errors:c.errors,limits:['本地模拟网络，40ms首包，1ms分片定时器受浏览器调度影响','未调用真实服务商，数字不能表示真实模型速度']},null,2));}
};

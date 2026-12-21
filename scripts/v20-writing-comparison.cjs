'use strict';
// 只执行用户提供源码中的上下文和传输函数。虚拟环境不含真实网络、文件或凭据接口。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{performance}=require('node:perf_hooks'),{createHash}=require('node:crypto');
const zip=process.argv[2];if(!zip)throw Error('用法 node scripts/v20-writing-comparison.cjs <用户提供的ZIP路径>');
const readZip="Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead($env:MOYUN_COMPARISON_ZIP); try { $e=$z.GetEntry('novel/ai.js');$r=[IO.StreamReader]::new($e.Open(),[Text.Encoding]::UTF8);try{[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($r.ReadToEnd()))}finally{$r.Dispose()} }finally{$z.Dispose()}";
const foreign=Buffer.from(execFileSync('powershell.exe',['-NoProfile','-Command',readZip],{encoding:'utf8',env:{...process.env,MOYUN_COMPARISON_ZIP:path.resolve(zip)},maxBuffer:2e6}).trim(),'base64').toString('utf8').replace(/\r\n/g,'\n').replace(/\r/g,'');
const own=fs.readFileSync(path.join(__dirname,'../source/moyun.single.html'),'utf8');
const span=(text,a,b)=>{const i=text.indexOf(a),j=text.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return text.slice(i,j);};
function fn(text,name){const re=new RegExp('^    (?:async )?function '+name+'[(]','m'),m=re.exec(text);assert(m,name);const tail=text.slice(m.index),end=/^    }/m.exec(tail);assert(end);return tail.slice(0,end.index+end[0].length);}
let text='';const packet=x=>'data: '+JSON.stringify(x)+'\n\n';
function response(size){const wire=text.match(new RegExp('[\\s\\S]{1,'+size+'}','g')).map(content=>packet({choices:[{delta:{content}}]})).join('')+packet({choices:[{delta:{},finish_reason:'stop'}]})+'data: [DONE]\n\n';const bytes=new TextEncoder().encode(wire);let offset=0;return new Response(new ReadableStream({pull(s){if(offset>=bytes.length)s.close();else s.enqueue(bytes.slice(offset,offset+=1024));}}),{headers:{'content-type':'text/event-stream'}});}
const request={ok:true,url:'https://comparison.invalid/v1/chat/completions',apiKey:'test-only',model:'fixture-writing',adapterId:'openai-compatible'};
const common={Response,ReadableStream,TextDecoder,TextEncoder,AbortController,DOMException,setTimeout,clearTimeout,setInterval,clearInterval,console,performance};
const c=vm.createContext({...common,settings:{value:{}},connectionCredentials:{value:{}},normalizeNoOutputTimeout:()=>45,uid:()=> 'comparison',saveData(){},showToast(){},fetch:async()=>response(30),cleanAIResponse:String,extractResponseReasoningBlocks:t=>({body:String(t),thinking:''}),splitSnowwingCotParts:(cot,native)=>({cot,native})});
vm.runInContext(span(own,'    function getAdapterIdForRequest(','    async function fetchAdapterCompletion(')+span(own,'    function extractAiUsage(data)','    const lastWritingUsage =')+span(own,'    function getAiResponseFinishReason(','    // 中文注释：判断素材主体语言')+span(own,'    function isAiReasoningLikePart(','    function parseAiStreamEventPayload(')+span(own,'    function extractAiResponseErrorMessage(','    async function createApiResponseError(')+span(own,'    function normalizeNativeReasoningPart(','    const charactersPromptString ='),c);
const f=vm.createContext({...common,window:{fetch:async()=>response(30)},isStandalone:()=>true});
vm.runInContext('let apiConfig='+JSON.stringify({apiUrl:request.url,apiKey:request.apiKey,model:request.model,temperature:1})+';let activeController=null;'+fn(foreign,'normalizeEndpoint')+fn(foreign,'validateFinish')+span(foreign,'    const CATEGORY_NAMES','    const NOTE_MARK')+fn(foreign,'streamChat')+fn(foreign,'stop'),f);
const metrics=[],cleaning=[];const quantile=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))];
const cleaner=vm.createContext({});
vm.runInContext(span(own,'function escapeRegExp(text)','/* ──── IndexedDB 存储层')+span(own,'    function stripSnowwingContextBlocks(','    // 中文注释：统一提取用量。'),cleaner);
vm.runInContext('const wordCountTarget={value:2500};'+span(own,'    function getChapterLengthContract(','    // 中文注释：v0.0.17 新预设系统配套'),cleaner);
(async()=>{
 for(const chars of [3000,12000,120000,1200000]){
  text='主角沿着雨棚寻找证人，确认船票留下的线索。'.repeat(Math.ceil(chars/20)).slice(0,chars);
  for(const app of ['moyun','novel-studio']){
   const times=[];for(let i=0;i<(chars<=12000?12:5);i++){const start=performance.now();let output;if(app==='moyun'){const cfg=c.buildAdapterRequest(request,[{role:'user',content:'相同请求'}],{stream:true});output=(await c.readAdapterResponse(await c.fetchAiAdapterResponse(cfg),request,{stream:true})).text;}else output=await f.streamChat([{role:'user',content:'相同请求'}]);assert.equal(output,text);if(i>1)times.push(performance.now()-start);}const result={app,outputChars:text.length,samples:times,p50Ms:quantile(times,.5),p95Ms:quantile(times,.95)};metrics.push(result);console.log('PASS transport',JSON.stringify(result));
  }
  const times=[];for(let i=0;i<5;i++){const start=performance.now();assert.equal(cleaner.cleanAIResponse(cleaner.extractResponseReasoningBlocks(text).body),text);if(i>1)times.push(performance.now()-start);}cleaning.push({chars,samples:times,p50Ms:quantile(times,.5),kind:'single-full-preview-clean'});
 }
 const contexts=[6,200].map(count=>{const rows=Array.from({length:count},(_,i)=>({chapter:{title:'旧章'+(i+1),content:('第'+(i+1)+'章。主角在码头寻找船夫，旧线索带来新的疑问。').repeat(250).slice(0,5000),summary:'主角在码头寻找船夫，旧线索带来新的疑问。'.repeat(10)}}));const block=f.buildContextBlock({title:'性能合成书',premise:'主角循着船票查明码头旧事。',lore:[],rules:[]},rows,count,'','');return{chapters:count,otherContextChars:block.length,otherContextBytes:Buffer.byteLength(block),otherTailChars:1200,otherRecentSummaryLimit:8,otherRelatedSummaryLimit:3};});
 const outputBudgets=[2500,10000,30000,1000000].map(target=>({requestedTarget:target,targetWords:cleaner.getChapterLengthContract(target).targetWords,maxTokens:cleaner.getChapterGenerationMaxTokens(target),retryMaxTokens:cleaner.getChapterGenerationMaxTokens(target,{attempt:1}),runawayWords:cleaner.getChapterRunawayCeiling(target)}));
 const report={passed:true,offline:true,sourceEntry:'novel/ai.js',sourceSha256:createHash('sha256').update(foreign).digest('hex'),metrics,cleaning,contexts,outputBudgets,limits:['同一合成SSE回放，只比较传输解析开销，不表示真实API耗时','cleaning 单次运行真实清理函数，没有模拟逐帧重绘或浏览器布局','上下文统计只含第三方上下文函数，完整系统提示词存在差异','没有执行第三方应用初始化、宿主原生网络或UI']};
 const out=path.join(__dirname,'../.ui-check/v20-writing-performance');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'comparison.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const {fn,section}=require('./v19-branch-harness.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
function requestHarness(){
 const calls=[],c={AbortController,DOMException,Date,setTimeout,clearTimeout,
  isModPermissionEnabled:()=>true,assertGenerationAuxiliaryCurrent(){},
  getModMemorySummaryRequestConfig:()=>({url:'https://summary.invalid/v1/chat/completions',apiKey:'test-only',model:'summary-model'}),
  cleanNarrativeChapterContent:ch=>ch.content,getSnowwingChapterStoryTime:()=>'',simpleHash:value=>value,
  isPredominantlyCjkMaterial:()=>true,pickCompletionVisibleText:result=>result.text,
  normalizeModMemorySummaryResponse:text=>text,isAiFinishReasonTruncated:reason=>/length|max_tokens/i.test(reason||''),
  memoryLibrary:{value:{settings:{summaryMaxTokens:1024}}},
  fetchAdapterCompletion:async(request,messages,options)=>{calls.push({request,messages,options});return{text:'人物保留铜钥匙。',finishReason:'stop'};}
 };
 vm.createContext(c);vm.runInContext(section('    const MOD_MEMORY_SUMMARY_DETAIL_SPECS =','    function normalizeModMemorySummaryDetail(')+['buildModMemorySummarySource','buildModMemorySummaryPrompt','isMemoryOutputTruncated','memoryTruncationError','requestModMemoryChapterSummary'].map(fn).join('\n'),c);
 return {c,calls,mod:{id:'snowwing'},config:{detail:'balanced',detailSpec:{minChars:180,maxChars:300},timeoutSec:20}};
}
function queueHarness({failure,concurrency=1,count=5}={}){
 const calls=[],writes=[],store={runs:[]},sources=new Map(),jobs=[];
 for(let i=0;i<count;i++){const source={sourceChapterId:'c'+i,sourceHash:'h'+i,content:'本章正文'+i};sources.set(source.sourceChapterId,source);jobs.push({job:{status:'pending',sourceChapterId:source.sourceChapterId,sourceHash:source.sourceHash,retryCount:0},entry:{summary:'旧完整记忆'+i},source});}
 const config={enabled:true,concurrency,maxRetries:2,detail:'balanced'},scope={branchId:'main'},c={AbortController,DOMException,Date,Map,Set,
  MOD_MEMORY_SUMMARY_SESSION_ID:'test-session',MOD_MEMORY_SUMMARY_FORMAT_CONTRACT_VERSION:9,
  isModPermissionEnabled:()=>true,getModMemorySummaryConfig:()=>config,
  getModMemorySummaryRequestConfig:()=>({url:'https://summary.invalid/v1/chat/completions',apiKey:'test-only',model:'summary'}),getModMemorySummarySchema:()=>({id:'memories'}),
  currentBookId:{value:'book'},getModMemorySummaryRunKey:()=> 'snowwing::book',getModMemoryActiveBranchScopeId:()=> 'main',isModExecutionValid:(_mod,bookId)=>c.currentBookId.value===bookId,
  modMemorySummaryRunning:{value:{}},modMemorySummaryRunControllers:new Map(),
  refreshModMemorySummaryMaterialEligibility:()=>({changed:false}),prepareModMemorySummaryJobs:()=>({jobs,scope,branchId:'main'}),
  getModMemorySummaryStore:()=>store,getModMemorySummarySourceById:(_mod,_branch,id)=>sources.get(id),
  uid:()=> 'queue',saveData(){},simpleHash:value=>value,sanitizeApiErrorDetail:String,
  isAiFinishReasonTruncated:reason=>/length|max_tokens/i.test(reason||''),
  getModMemorySummaryBodyText:text=>text,assertModMemorySummaryBodySeparatesStoryTime:text=>text,
  writeModMemorySummaryMaterial:(_mod,_scope,source,_entry,text)=>{writes.push({id:source.sourceChapterId,text});return{added:1};},
  disableModMemorySummaryMaterialRow(){},waitForModMemorySummaryRetry:async()=>{},
  requestModMemoryChapterSummary:async(_mod,source,_config,payload)=>{calls.push({id:source.sourceChapterId,attempt:payload.attempt});if(failure)return failure(calls.length,source,payload,c);return '新完整记忆';}
 };
 vm.createContext(c);vm.runInContext(['isMemoryOutputTruncated','createModMemorySummaryAbortError','createModMemorySummaryStaleError','isModMemorySummaryAbortError','assertModMemorySummaryRunCurrent','appendModMemorySummaryRun','runModMemorySummaryQueue'].map(fn).join('\n'),c);
 return {c,calls,writes,store,jobs,sources,config,run:()=>c.runModMemorySummaryQueue({id:'snowwing'})};
}
test('白鸟总结并发最多2路，不沿用旧10路配置',()=>{
 for(const saved of [undefined,1,5,10,999]){const c={getModSettingValue:(_mod,key)=>key==='memorySummaryConcurrency'?saved:undefined,getModBooleanSetting:()=>true};vm.createContext(c);vm.runInContext(section('    const MOD_MEMORY_SUMMARY_DETAIL_SPECS =','    function getModMemorySummaryRequestConfig('),c);assert.ok(c.getModMemorySummaryConfig({}).concurrency<=2,String(saved));}
});
test('白鸟请求只组装目标章正文，不继承预设、邻章或全局写作参数',async()=>{
 const {c,calls,mod,config}=requestHarness(),body='林岚将铜钥匙交给顾迟。'+'正文'.repeat(13000)+'目标尾哨兵';
 const source=c.buildModMemorySummarySource({id:'c',title:'目标章',branchId:'main',content:body,authorInput:'作者哨兵',preset:'预设哨兵',summary:'旧摘要哨兵'},0,'main');
 await c.requestModMemoryChapterSummary(mod,source,config,{attempt:0});await c.requestModMemoryChapterSummary(mod,source,config,{attempt:3});
 assert.equal(calls.length,2);for(const {request,messages,options}of calls){assert.equal(request.adapterId,'openai-compatible');assert.equal(messages.length,2);assert.equal(messages[0].role,'system');assert.equal(messages[1].role,'user');assert.match(messages[1].content,/唯一总结目标：章节正文/);assert.ok(messages[1].content.endsWith(body));assert.doesNotMatch(JSON.stringify(messages),/作者哨兵|预设哨兵|旧摘要哨兵/);assert.equal(options.useGlobalSettings,false);assert.equal(options.omitTemperature,true);assert.equal(options.stream,false);assert.equal(options.maxTokens,1024);}
});
test('白鸟结果带长度截断标记时不视为完整总结',async()=>{
 const {c,mod,config}=requestHarness();c.fetchAdapterCompletion=async()=>({text:'半截内容',finishReason:'length'});
 await assert.rejects(c.requestModMemoryChapterSummary(mod,{content:'目标正文'},config),error=>error.code==='output-truncated');
});
test('400等配置错误停止整个白鸟队列，不重试、不覆盖完整旧记忆',async()=>{
 for(const status of [400,401,403,404,413,422]){const h=queueHarness({failure:()=>{throw Object.assign(Error('API '+status+': invalid request'),{status,retryable:false});}}),before=clone(h.jobs.map(j=>j.entry.summary));await h.run();assert.equal(h.calls.length,1,String(status));assert.equal(h.writes.length,0);assert.deepEqual(h.jobs.map(j=>j.entry.summary),before);assert.equal(h.store.runs[0].retryAttempts,0,String(status));assert.equal(h.store.runs[0].failed,1);assert.match(h.store.runs[0].error,new RegExp(String(status)));assert.equal(h.c.modMemorySummaryRunControllers.size,0);}
});
test('白鸟截断停批，已经完成的章保留、半截与未开始章节保留旧记忆',async()=>{
 const h=queueHarness({failure:n=>{if(n===1)return '首章完整新记忆';throw Object.assign(Error('输出达到长度上限'),{code:'output-truncated'});}});await h.run();assert.equal(h.calls.length,2);assert.equal(h.writes.length,1);assert.equal(h.jobs[0].entry.summary,'首章完整新记忆');assert.equal(h.jobs[1].entry.summary,'旧完整记忆1');assert.equal(h.jobs[4].entry.summary,'旧完整记忆4');assert.equal(h.store.runs[0].completed,1);assert.equal(h.store.runs[0].retryAttempts,0);assert.ok(h.store.runs[0].error);
});
test('临时429只计实际发生的重试，成功后才写入',async()=>{
 const h=queueHarness({count:1,failure:n=>{if(n===1)throw Object.assign(Error('API 429: rate limit'),{status:429,retryable:true});return '重试完整记忆';}});const result=await h.run();assert.equal(result.status,'completed');assert.equal(h.calls.length,2);assert.deepEqual(h.calls.map(row=>row.attempt),[0,1]);assert.equal(result.retryAttempts,1);assert.equal(h.writes.length,1);assert.equal(h.jobs[0].entry.summary,'重试完整记忆');
});
test('两路在途遇400只允许已有请求结束，不再启动后续章或写入晚到结果',async()=>{
 const h=queueHarness({concurrency:2,failure:n=>{if(n===1)throw Object.assign(Error('API 400: invalid request'),{status:400,retryable:false});return '并发晚到结果';}});await h.run();assert.equal(h.calls.length,2);assert.equal(h.writes.length,0);assert.ok(h.jobs.every((row,index)=>row.entry.summary==='旧完整记忆'+index));assert.equal(h.c.modMemorySummaryRunControllers.size,0);
});
test('白鸟请求返回期间正文或书籍改变，晚到结果不写入',async()=>{
 for(const change of ['source','book']){const h=queueHarness({count:1,failure:(_n,source,_payload,c)=>{if(change==='source')c.getModMemorySummarySourceById=()=>({...source,sourceHash:'作者手改'});else c.currentBookId.value='other';return '晚到结果';}});await h.run();assert.equal(h.writes.length,0,change);assert.equal(h.jobs[0].entry.summary,'旧完整记忆0',change);}
});

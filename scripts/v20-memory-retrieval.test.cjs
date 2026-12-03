'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const {fn,section}=require('./v19-branch-harness.cjs'),clone=v=>JSON.parse(JSON.stringify(v));
function app(extra={}){
 const ref=value=>({value}),calls=[],saved=[],toasts=[];
 const c={AbortController,DOMException,Date,deepClone:clone,settings:ref({}),currentBookId:ref('book'),activeBranchId:ref('main'),isGenerating:ref(false),chapters:ref([{id:'a',branchId:'main',content:'林岚把铜钥匙交给顾迟。',memoryUserInput:'AUTHOR_SENTINEL'},{id:'b',branchId:'main',content:'顾迟带钥匙离开。'}]),memoryLibrary:ref({settings:{enabled:true,autoSummarize:false,classicConcurrency:2,summaryMaxTokens:1024},memories:[],groups:[],blocks:[]}),memoryProgress:ref({busy:false}),memoryFailures:ref({}),memoryLastRecall:ref([]),memoryController:null,memorySettingsKey:()=> 'config',cleanNarrativeChapterContent:ch=>ch.content,cleanAIResponse:t=>t,sanitizeApiErrorDetail:String,memoryChapterHash:ch=>ch.content,getMemoryRequest:()=>({ok:true,model:'summary'}),getValidMemoryRows:()=>[],showToast:(...a)=>toasts.push(a),saveData:()=>{},saveDataNow:async reason=>{saved.push(reason);return true;},isAiFinishReasonTruncated:r=>/length|max_tokens/i.test(r||''),fetchAdapterCompletion:async(req,m,o)=>{calls.push({req,m,o});return{text:'林岚把铜钥匙交给顾迟。'};},...extra};
 c.visibleChapters=c.chapters;vm.createContext(c);
 vm.runInContext(section('    const MEMORY_SUMMARY_PROMPT =','    function scheduleMemoryWork('),c);
 return {c,calls,saved,toasts};
}
test('增强旧配置回退基础模式，保留原记忆、合并记录与向量材料',()=>{
 const c={deepClone:clone};vm.createContext(c);vm.runInContext(fn('normalizeMemoryLibrary'),c);
 const raw={settings:{enabled:true,mode:'enhanced',autoIndexBlocks:true,rerankEnabled:true},memories:[{chapterId:'a',text:'旧事实',vector:{data:'kept'}}],blocks:[{id:'p',chapterId:'a',text:'原文块',kind:'parent'}],groups:[{text:'旧合并记忆',sourceMemories:[]}]};
 const next=c.normalizeMemoryLibrary(raw);assert.equal(next.settings.mode,'classic');assert.equal(next.settings.rerankEnabled,false);assert.equal(next.settings.autoIndexBlocks,false);assert.equal(next.settings.summaryMaxTokens,1024);for(const key of ['memories','blocks','groups'])assert.deepEqual(clone(next[key]),raw[key]);
});
test('补录只发送目标章正文，不发送预设、作者输入、邻章或全局生成参数',async()=>{
 const {c,calls}=app();await c.runMemoryBackfill();assert.equal(calls.length,2);assert.equal(c.memoryLibrary.value.memories.length,2);
 for(let i=0;i<calls.length;i++){const {m,o}=calls[i];assert.equal(m.length,2);assert.equal(m[0].role,'system');assert.equal(m[1].content,'【目标章节正文：唯一总结目标】\n'+c.chapters.value[i].content);assert.ok(!JSON.stringify(m).includes('AUTHOR_SENTINEL'));assert.equal(o.useGlobalSettings,false);assert.equal(o.omitTemperature,true);assert.equal(o.maxTokens,1024);}
});
test('未变化的有效记忆跳过，自动总结关闭时零请求',async()=>{
 const {c,calls}=app();c.getValidMemoryRows=()=>c.chapters.value.map(ch=>({chapterId:ch.id}));await c.runMemoryBackfill();assert.equal(calls.length,0);c.getValidMemoryRows=()=>[];await c.runMemoryBackfill({automatic:true});assert.equal(calls.length,0);
});
test('400立即停批，不重复请求，不覆盖旧记忆',async()=>{
 const {c,calls}=app();c.memoryLibrary.value.settings.classicConcurrency=1;c.memoryLibrary.value.memories=[{chapterId:'a',text:'旧记忆'}];c.fetchAdapterCompletion=async()=>{calls.push(1);throw Object.assign(Error('API 400: unsupported parameter'),{status:400,retryable:false});};
 await c.runMemoryBackfill();assert.equal(calls.length,1);assert.equal(c.memoryLibrary.value.memories[0].text,'旧记忆');assert.match(c.memoryProgress.value.error,/400/);assert.equal(c.memoryProgress.value.busy,false);
});
test('输出截断后停批，半截不覆盖旧记录',async()=>{
 const {c,calls}=app();c.memoryLibrary.value.settings.classicConcurrency=1;c.memoryLibrary.value.memories=[{chapterId:'a',text:'原有完整事实'}];c.fetchAdapterCompletion=async()=>{calls.push(1);return{text:'未完成的',finishReason:'length'};};await c.runMemoryBackfill();assert.equal(calls.length,1);assert.equal(c.memoryLibrary.value.memories[0].text,'原有完整事实');assert.match(c.memoryProgress.value.error,/输出上限/);
});
test('保存失败恢复旧记录，正文变化或切书的晚到结果不写入',async()=>{
 for(const change of ['save','body','book']){const {c}=app();c.memoryLibrary.value.settings.classicConcurrency=1;c.chapters.value=c.chapters.value.slice(0,1);c.memoryLibrary.value.memories=[{chapterId:'a',text:'作者原有记录'}];c.saveDataNow=async()=>false;c.fetchAdapterCompletion=async()=>{if(change==='body')c.chapters.value[0].content+='手改';if(change==='book')c.currentBookId.value='other';return{text:'迟到结果'};};await c.runMemoryBackfill();assert.equal(c.memoryLibrary.value.memories[0].text,'作者原有记录',change);}
});
test('补录确认给出准确请求数，取消不请求，确认期间切书不启动',()=>{
 const {c,calls}=app();let confirm;c.openConfirm=(cfg,cb)=>{confirm={cfg,cb};};c.confirmMemoryBackfill();assert.match(confirm.cfg.message,/2 章/);assert.equal(calls.length,0);c.currentBookId.value='other';confirm.cb();assert.equal(calls.length,0);
});
test('旧增强召回入口不调用API、不附加额外上下文',async()=>{
 const {c}=app();const source=fs.readFileSync('source/moyun.single.html','utf8'),start=source.indexOf('    async function appendEnhancedMemoryRecall('),end=source.indexOf('    function buildLibrarySnapshot',start);vm.runInContext(source.slice(start,end),c);const messages=[{role:'user',content:'原输入'}];assert.equal(await c.appendEnhancedMemoryRecall(messages),messages);assert.equal(c.memoryLastRecall.value.length,0);
});
test('白鸟临时锁定为未完，关闭后恢复本书原值和关闭标记',()=>{
 const ref=value=>({value});for(const original of [false,true]){let bird=false;const c={novel:ref({unfinishedMode:original,unfinishedModeClosed:!original}),isSnowwingPresetLocked:()=>bird,chapterOutlines:ref([]),computed:f=>typeof f==='function'?{get value(){return f();}}:{get value(){return f.get();},set value(v){f.set(v);}},saveData(){},showToast(){},markUnfinishedPlanComplete(){}};vm.createContext(c);vm.runInContext(fn('isUnfinishedModeActive')+section('    const unfinishedModeToggle =','    const reverseOutlineState =')+';globalThis.toggle=unfinishedModeToggle;globalThis.can=canToggleUnfinishedMode;',c);bird=true;assert.equal(c.toggle.value,true);assert.equal(c.can.value,false);c.toggle.value=false;assert.equal(c.novel.value.unfinishedMode,original);bird=false;assert.equal(c.toggle.value,original);assert.equal(c.novel.value.unfinishedModeClosed,!original);}
});

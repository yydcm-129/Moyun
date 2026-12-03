'use strict';
const assert=require('node:assert/strict');
module.exports=async function(c,check){
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 await c.ev(()=>{
  __s.cancelMemoryWork();__s.syncBookData();
  window.__memoryUi={book:__s.currentBookId,model:__s.settings.memoryEmbeddingModel,contextSettings:{...__s.settings},fetch};
  __s.books.push({id:'v18-memory-ui',title:'记忆按钮隔离书',novel:{title:'记忆按钮隔离书'},chapters:[],characters:[]});__s.loadBook('v18-memory-ui');
  __s.chapters=[1,2].map(no=>({id:'ui-chapter-'+no,branchId:'main',title:'按钮测试'+no,content:'UI_CHAPTER_'+no+'：铜钥匙在阿雪手中。',summary:'UI_SUMMARY_'+no+'：铜钥匙由阿雪保管。'}));
  Object.assign(__s.settings,{contextUseFullText:true,contextFullChapters:2,contextCompactMode:false,contextHistoryCharLimit:100000,contextUseRangeSummaries:false});
  __s.memoryLibrary=__s.normalizeMemoryLibrary({settings:{enabled:false,replaceHistoryWithSummaries:true,mode:'enhanced',summaryKeepChapters:1},blocks:[{id:'ui-legacy-block',chapterId:'ui-chapter-1',kind:'parent',text:'旧向量材料',vector:{data:'legacy-vector',dims:1}}]});
  __memoryUi.calls=[];window.fetch=async(url,opts={})=>{
   const body=JSON.parse(opts.body||'{}');__memoryUi.calls.push({url:String(url),body});
   if(String(url).includes('/embeddings')||String(url).includes(':batchEmbedContents')||String(url).includes('/rerank'))throw Error('基础记忆不应调用向量或重排');
   const messages=body.messages||[],target=messages.find(m=>m.role==='user')?.content||'',no=Number((target.match(/UI_CHAPTER_(\d+)/)||[])[1]);
   if(!no)throw Error('补录请求缺少唯一目标正文');
   return Response.json({choices:[{message:{content:'记忆'+no+'：阿雪保管铜钥匙。'},finish_reason:'stop'}]});
  };
  __memoryUi.summaryFetch=window.fetch;
  __s.openStoryBibleWorkbench('memory');
 });await delay(450);
 try{
  await check('基础记忆说明可见，增强控件停用；旧模型配置和索引切书仍保留',async()=>{
   const d=await c.ev(async()=>{
    const classic=!!document.querySelector('[data-memory-classic]'),enhanced=!!document.querySelector('[data-memory-embedding]');
    const selected=__s.settings.memoryEmbeddingModel;__s.syncBookData();__s.loadBook(__memoryUi.book);
    const other={model:__s.settings.memoryEmbeddingModel,mixed:__s.chapters.some(ch=>ch.id.startsWith('ui-chapter-'))||__s.memoryLibrary.memories.some(m=>m.chapterId.startsWith('ui-chapter-'))};
    __s.loadBook('v18-memory-ui');__s.openStoryBibleWorkbench('memory');await Vue.nextTick();
    return{classic,enhanced,selected,other,returned:__s.settings.memoryEmbeddingModel,rows:__s.memoryLibrary.memories.length,mode:__s.memoryLibrary.settings.mode,oldIndex:__s.memoryLibrary.blocks[0]?.vector?.data};
   });assert.equal(d.classic,true);assert.equal(d.enhanced,false);assert.equal(d.other.model,d.selected);assert.equal(d.other.mixed,false);assert.equal(d.returned,d.selected);assert.equal(d.rows,0);assert.equal(d.mode,'classic');assert.equal(d.oldIndex,'legacy-vector');return d;
  });
  await check('记忆补录按钮：确认两次请求后各章只发送本章正文，不调用向量',async()=>{
   await c.ev(async()=>{[...document.querySelector('[data-memory-library]').querySelectorAll('button')].find(b=>b.textContent.includes('补录缺失记忆')).click();await Vue.nextTick();if(!__s.showConfirm)throw Error('补录缺少请求数确认');await __s.execConfirm();});
   for(let i=0;i<100&&await c.ev(()=>__s.memoryProgress.busy);i++)await delay(30);
   const d=await c.ev(()=>({busy:__s.memoryProgress.busy,error:__s.memoryProgress.error,memories:__s.memoryLibrary.memories.map(m=>({id:m.chapterId,text:m.text,vector:!!m.vector})),blocks:__s.memoryLibrary.blocks.length,oldIndex:__s.memoryLibrary.blocks[0]?.vector?.data,requests:__memoryUi.calls.map(row=>({url:row.url,messages:row.body.messages,maxTokens:row.body.max_tokens})),labels:[...document.querySelectorAll('[data-memory-library] article')].map(a=>a.textContent)}));
   assert.equal(d.busy,false);assert.equal(d.error,'');assert.equal(d.memories.length,2);assert.deepEqual(d.memories.map(m=>m.id).sort(),['ui-chapter-1','ui-chapter-2']);assert.equal(d.blocks,1);assert.equal(d.oldIndex,'legacy-vector');assert.equal(d.requests.length,2);assert.ok(d.memories.every(m=>!m.vector));for(const row of d.requests){assert.equal(row.messages.length,2);assert.equal(row.messages[0].role,'system');assert.equal(row.messages[1].role,'user');assert.equal((row.messages[1].content.match(/UI_CHAPTER_/g)||[]).length,1);assert.ok(!row.messages[1].content.includes('UI_SUMMARY_'));assert.equal(row.maxTokens,1024);}assert.ok(d.labels.every(t=>t.includes('章')&&!t.includes('楼层')));return d;
  });
  await check('记忆编辑、停用/启用与重新记录按钮：写作上下文实时更新',async()=>{
   const d=await c.ev(async()=>{
    const article=()=>document.querySelector('[data-memory-library] article');__s.memoryLibrary.memories[0].vector={data:'legacy-vector',dims:1};__s.memoryLibrary.memories[0].vectorTextHash='legacy-hash';
    const input=article().querySelector('textarea');input.value='UI_EDITED_MEMORY：阿雪保管钥匙。';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));await Vue.nextTick();
    __s.memoryLibrary.settings.enabled=true;
    const edited=__s.buildMemoryHistory(__s.visibleChapters).text;const cleared=!__s.memoryLibrary.memories[0].vector&&!__s.memoryLibrary.memories[0].vectorTextHash;
    [...article().querySelectorAll('button')].find(b=>b.textContent.trim()==='停用').click();await Vue.nextTick();
    const disabled=__s.buildMemoryHistory(__s.visibleChapters).text;
    [...article().querySelectorAll('button')].find(b=>b.textContent.trim()==='启用').click();await Vue.nextTick();const enabled=__s.buildMemoryHistory(__s.visibleChapters).text;
    __s.memoryLibrary.settings.enabled=false;__s.cancelMemoryWork();
    [...article().querySelectorAll('button')].find(b=>b.textContent.trim()==='重新记录').click();
    for(let i=0;i<100&&__s.memoryProgress.busy;i++)await new Promise(r=>setTimeout(r,20));await Vue.nextTick();
    return{edited,cleared,disabled,enabled,recorded:article().querySelector('textarea').value,error:__s.memoryProgress.error};
   });assert.ok(d.edited.includes('UI_EDITED_MEMORY'));assert.equal(d.cleared,true);
   // 当前规则用摘要补足旧章；停用记忆后仍须保留事实，不能把停用项带回请求。
   assert.ok(d.disabled.includes('UI_SUMMARY_1')&&!d.disabled.includes('UI_EDITED_MEMORY'),JSON.stringify(d));
   assert.ok(d.disabled.includes('UI_CHAPTER_2'));assert.ok(d.enabled.includes('UI_EDITED_MEMORY'));assert.ok(d.recorded.startsWith('记忆1：'));assert.equal(d.error,'');return d;
  });
  await check('记忆停止按钮：取消在途补录，晚到响应不写入',async()=>{
   const d=await c.ev(async()=>{
    __s.cancelMemoryWork();__s.memoryLibrary.memories=[];await Vue.nextTick();
    const pending=[];window.fetch=async(url,opts)=>new Promise(resolve=>pending.push(()=>__memoryUi.summaryFetch(url,{...opts,signal:undefined}).then(resolve)));
    [...document.querySelector('[data-memory-library]').querySelectorAll('button')].find(b=>b.textContent.includes('补录缺失记忆')).click();await Vue.nextTick();await __s.execConfirm();for(let i=0;i<30&&!pending.length;i++)await new Promise(r=>setTimeout(r,10));await Vue.nextTick();if(!pending.length)throw Error('补录任务没有发起请求，无法验证停止中的晚到响应');
    const running=__s.memoryProgress.busy;[...document.querySelector('[data-memory-library]').querySelectorAll('button')].find(b=>b.textContent.trim()==='停止').click();await Vue.nextTick();
    for(const release of pending)release();await new Promise(r=>setTimeout(r,150));
    window.fetch=__memoryUi.summaryFetch;return{running,busy:__s.memoryProgress.busy,rows:__s.memoryLibrary.memories.length,stopped:![...document.querySelector('[data-memory-library]').querySelectorAll('button')].some(button=>button.textContent.trim()==='停止')};
   });assert.equal(d.running,true);assert.equal(d.busy,false);assert.equal(d.rows,0);assert.equal(d.stopped,true);return d;
  });
 }finally{
  await c.ev(()=>{window.fetch=__memoryUi.fetch;__s.cancelMemoryWork();__s.loadBook(__memoryUi.book);__s.books=__s.books.filter(b=>b.id!=='v18-memory-ui');Object.assign(__s.settings,__memoryUi.contextSettings);__s.settings.memoryEmbeddingModel=__memoryUi.model;__s.closeStoryBibleWorkbench();delete window.__memoryUi;});
 }
};

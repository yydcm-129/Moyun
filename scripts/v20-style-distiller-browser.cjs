'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const pack=require('../mods/文风蒸馏器1.6_喜欢与本书固定版.json');
module.exports=async function(c){
 const out=path.join(__dirname,'../.ui-check/v20-style');fs.mkdirSync(out,{recursive:true});
 const results=[];
 function pass(name,data={}){results.push({name,...data});console.log('PASS',name,JSON.stringify(data));}
 async function waitFor(fn){for(let i=0;i<100;i++){if(await c.ev(fn))return;await c.delay(50);}throw Error('等待超时 '+fn+' '+JSON.stringify(await c.ev(()=>[__s.distill.message,__s.showConfirm,__s.isDistillingStyle,__s.activeModModalKey])));}
 async function click(label){
  const pt=await c.ev(label=>{const b=[...document.querySelectorAll('[data-moyun-hosted-modal-view="ow-distill-modal"] button')].find(el=>el.textContent.trim()===label);if(!b)throw Error(label+'不存在');b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,h:r.height,hit:b.contains(document.elementFromPoint(x,y)),disabled:b.disabled};},label);
  assert.ok(pt.hit && pt.h>=44 && !pt.disabled,label+' '+JSON.stringify(pt));
  for(const type of ['mousePressed','mouseReleased'])await c.send('Input.dispatchMouseEvent',{type,...{x:pt.x,y:pt.y},button:'left',clickCount:1});await c.delay(90);
 }
 async function generate(){return c.ev(async()=>{
  const s=__s;window.__requests=[];s.nextChapterPrompt='他们到达码头';await s.startGeneration({count:1});
  for(let i=0;i<300&&s.isGenerating;i++)await new Promise(resolve=>setTimeout(resolve,25));
  const sys=__requests[0]?.messages.filter(m=>m.role==='system').map(m=>m.content).join('\n')||'';
  return {requests:__requests.length,model:__requests[0]?.model,rule:(sys.match(/RULE_TWO/g)||[]).length,first:sys.includes('RULE_ONE'),forbidden:sys.includes('禁止泛泛抒情'),sample:/CLIP_LOCAL|FILE_TEXT|FOREIGN_CLIP|GUIDE_PRIVATE|喜欢范文/.test(sys)};
 });}
 function mock(){
  const s=__s;Object.assign(s.settings,{streamEnabled:true,enableReviewer:false,enableThinking:false,commentInline:false,autoTimelineSupplement:false,geminiTestInput:false,preventTruncation:false,secondRoundSupplementEnabled:false,thirdRoundSupplementEnabled:false});s.nsfwSettings.enabled=false;s.priorityEnabled=false;s.imageGenEnabled=false;s.wordCountTarget=600;s.generateCount=1;
  window.__requests=[];
  window.fetch=async(url,options)=>{
   const req=JSON.parse(options.body);__requests.push(req);
   const guide='---\nname: 刻画\n---\n# 写作风格指南\n## 风格概述\nGUIDE_PRIVATE\n## 核心特点\n动作。\n## 特色表达\n短句。\n## 写作示例\n他收伞。\n## 注意事项\n不解释。';
   const content=JSON.stringify(req.messages).includes('文学风格分析师')?guide+'\n<<<JSON>>>\n'+JSON.stringify({name:'刻画',prompt:window.__styleRule||'RULE_TWO 用动作写情绪',forbidden:'禁止泛泛抒情',guide}):'夜渡\n'+'他撑开旧伞，走向渡口。'.repeat(63)+'\n---剧情摘要---\n他在夜色中撑开旧伞，独自抵达了河边的渡口。';
   return req.stream?new Response('data: '+JSON.stringify({choices:[{delta:{content},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}}):Response.json({choices:[{message:{content},finish_reason:'stop'}]});
  };
 }
 let passed=false;
 try{
  const err=await c.ev(pack=>{
   const s=__s;
   const clip={id:'one',branchId:'main',chapterId:'chapter',chapterTitle:'风雨',snapshot:'CLIP_LOCAL',paragraphIndex:0};
   s.books.push({id:'bookA',title:'甲',novel:{title:'甲',favoriteClips:[clip]},chapters:[{id:'chapter',branchId:'main',title:'风雨',content:'CURRENT_CHAPTER',versions:[]}],characters:[]},{id:'bookB',title:'乙',novel:{title:'乙',favoriteClips:[{...clip,paragraphIndex:null,snapshot:'青禾走过石桥 FOREIGN_CLIP',sourceCharacterNames:['青禾']}]},chapters:[],characters:[]});
   s.loadBook('bookA');const p=s.createConnectionProfile({name:'文风模拟',templateId:'openai-compatible',baseUrl:'https://style.invalid/v1',defaultModel:'style-fixture',apiKey:'test-only',lastTest:{status:'ok'}});s.connectionCenter.defaultProfileId=p.profile.id;s.connectionCenter.moduleRoutes={};
   s.handleModImport({target:{files:[new File([JSON.stringify(pack)],'style.json')]}});return s.validateModPack(pack);
  },pack);assert.ok(!err,err);await waitFor(()=>__s.showConfirm);await c.ev(async()=>{await __s.execConfirm();});await c.delay(450);
  await c.ev(mock);
  await c.ev(()=>{const s=__s;s.getModTableRows(s.styleDistiller.id,'distilledStyles').push({id:'old',name:'刻画',prompt:'RULE_ONE'});s.openDistiller(true);});
  await c.settleAnimations('[data-distill-panel]');pass('真实 JSON 文件导入、工作台打开');
  for(const [width,height] of [[1280,800],[1024,1366],[768,1024],[390,844],[360,800],[740,360],[320,740]]){
   await c.ev(dark=>{if(__s.isDark!==dark)__s.toggleTheme();},width===390||width===1024||width===740);
   await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1200});await c.send('Emulation.setTouchEmulationEnabled',{enabled:width<1200});await c.delay(280);
   const layout=await c.ev(()=>{const panel=document.querySelector('[data-distill-panel]'),body=panel.closest('[data-moyun-hosted-modal-body]');const b=panel.querySelector('button');b.scrollIntoView({block:'center',behavior:'instant'});const rect=b.getBoundingClientRect();return {overflow:body.scrollWidth-body.clientWidth,h:rect.height,hit:b.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)),w:panel.clientWidth};});
   assert.ok(layout.overflow<=1 && layout.h>=44 && layout.hit && layout.w>180,JSON.stringify({width,...layout}));pass('工作台 '+width+'×'+height,layout);
   if(width===390||width===1280||width===320)fs.writeFileSync(path.join(out,'panel-'+width+'.png'),Buffer.from((await c.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  await click('加入当前章');assert.match(await c.ev(()=>__s.distill.text),/CURRENT_CHAPTER/);await click('清空素材');
  const boundary=await c.ev(async()=>{const s=__s;s.distill.text='长'.repeat(30001);await s.distillFavoriteStyle(s.styleDistiller);await new Promise(requestAnimationFrame);const data={disabled:document.querySelector('[data-distill-panel] button.btn-primary').disabled,requests:__requests.length};s.clearDistillDraft();return data;});assert.deepEqual(boundary,{disabled:true,requests:0});pass('30001 字阻止发送',boundary);
  await c.ev(()=>{const input=document.querySelector('[data-distill-panel] input[type=file]'),dt=new DataTransfer();for(const [name,data] of [['a.txt','FILE_TEXT'],['b.md','MARKDOWN'],['c.jsonl','{"is_user":true,"mes":"IGNORE_ME"}\n{"is_user":false,"mes":"JSONL_TEXT"}']])dt.items.add(new File([data],name));input.files=dt.files;input.dispatchEvent(new Event('change'));});
  await waitFor(()=>__s.distill.text.includes('JSONL_TEXT'));
  await click('喜欢 · 0');
  await c.ev(async()=>{const box=document.querySelector('[data-distill-panel]');box.querySelector('input[type=checkbox]').click();await new Promise(requestAnimationFrame);box.querySelectorAll('.distill-likes input').forEach(el=>el.click());});
  const material=await c.ev(()=>({text:__s.distillMaterial,requests:__requests.length}));assert.equal(material.requests,0);assert.equal(material.text,'FILE_TEXT\n\nMARKDOWN\n\nJSONL_TEXT\n\nCLIP_LOCAL\n\nA走过石桥 FOREIGN_CLIP');pass('两书快照与三文件合并、跨书替名、未发送',material);
  await click('蒸馏并固定到本书');await waitFor(()=>__s.distill.message.includes('已固定'));
  const info=await c.ev(()=>({rows:__s.getModTableRows(__s.styleDistiller.id,'distilledStyles').length,requests:__requests.length,sent:__requests[0].messages[1].content.endsWith(__s.distillMaterial+'\n样本较短时只总结能确定的风格特征，不要编造。'),prompt:__s.getMergedStylePrompt(),id:__s.currentWritingStyleId}));assert.equal(info.rows,2);assert.equal(info.requests,1);assert.ok(info.sent);assert.match(info.prompt,/RULE_TWO/);pass('同名追加、自动固定、只发所选材料',info);
  // 不额外保存，直接验证蒸馏操作本身的 IndexedDB 提交。
  await c.navigate();await c.ev(mock);
  assert.equal(await c.ev(()=>__s.currentWritingStyleId),info.id);
  const preview=await c.ev(async()=>{const s=__s,m=s.styleDistiller;__requests.length=0;await s.runModAiTool(m,m.aiTools.find(t=>t.id==='owTestWrite'));const body=JSON.stringify(__requests[0].messages);return {rule:body.includes('RULE_TWO'),forbidden:body.includes('禁止泛泛抒情'),other:/RULE_ONE|CLIP_LOCAL|GUIDE_PRIVATE/.test(body)};});assert.deepEqual(preview,{rule:true,forbidden:true,other:false});pass('试写与正文使用同一份规则',preview);
  const expected={requests:1,model:'style-fixture',rule:1,first:false,forbidden:true,sample:false};
  for(let i=0;i<2;i++){const actual=await generate();assert.deepEqual(actual,expected);pass('刷新后正文 '+(i+1),actual);}
  const other=await c.ev(async()=>{const s=__s;await s.switchBook('bookB');const b=s.getMergedStylePrompt();await s.switchBook('bookA');return {b,id:s.currentWritingStyleId,draft:s.distill.text};});assert.deepEqual(other,{b:'',id:info.id,draft:''});pass('按书隔离、切回恢复',other);
  await c.ev(()=>__s.openDistiller());await c.settleAnimations('[data-distill-panel]');await click('固定到本书');await waitFor(()=>__s.getMergedStylePrompt().includes('RULE_ONE'));pass('切回旧行');
  await c.ev(async id=>{
   const s=__s;s.activeModModalKey='';await s.selectBookStyle(id);
   s.toggleModEnabled(s.styleDistiller);await s.execConfirm();
   if(!await s.saveDataNow('验收停用插件'))throw Error('停用状态保存失败');
  },info.id);
  await c.navigate();await c.ev(mock);
  const disabled=await c.ev(async()=>{
   const s=__s;await s.importDistillFiles({target:{files:[new File(['BLOCKED'],'a.txt')]}});
   return {enabled:!!s.styleDistiller,material:s.distill.text,selected:s.currentWritingStyleId};
  });
  assert.deepEqual(disabled,{enabled:false,material:'',selected:info.id});assert.deepEqual(await generate(),expected);pass('停用插件后刷新，外部导入关闭，正文沿用固定规则',disabled);
  await c.ev(()=>{__s.getPipelineLayer('style').enabled=false;});const off={...expected,rule:0,forbidden:false};assert.deepEqual(await generate(),off);pass('关闭文风层停发');
  const lock=await c.ev(()=>{const s=__s;s.getPipelineLayer('style').enabled=true;s.modPacks.push({id:'moyun.linxun.snowwing-pair',name:'白鸟·雪翼成双',enabled:true});const locked=s.getMergedStylePrompt()==='' && s.bookStyleStatus.includes('白鸟');s.modPacks.pop();return {locked,restored:s.getMergedStylePrompt().includes('RULE_TWO')};});assert.deepEqual(lock,{locked:true,restored:true});pass('白鸟接管暂停且解除后恢复',lock);
  await c.ev(async()=>{__s.getPipelineLayer('style').enabled=true;__s.modPacks.find(m=>m.id==='moyun.style.distiller.openwrite.merge').enabled=true;await __s.selectBookStyle('');});assert.deepEqual(await generate(),off);pass('取消固定不回退首行');
  const removed=await c.ev(async id=>{
   const s=__s;await s.selectBookStyle(id);s.deleteModPack(s.modPacks.indexOf(s.styleDistiller));await s.execConfirm();
   return {packs:s.modPacks.length,selected:s.currentWritingStyleId,privateData:!!s.modPrivateData['moyun.style.distiller.openwrite.merge']};
  },info.id);
  assert.deepEqual(removed,{packs:0,selected:info.id,privateData:false});assert.deepEqual(await generate(),expected);pass('卸载插件清理私有数据后仍只使用固定副本',removed);
  const legacy=process.env.MOYUN_STYLE_LEGACY ? JSON.parse(fs.readFileSync(process.env.MOYUN_STYLE_LEGACY,'utf8')) : null;
  await c.ev(async({pack,legacy})=>{
   const s=__s;await s.switchBook('bookB');const old=s.normalizeModPack(legacy||pack);old.dataSchemas.find(table=>table.id==='distilledStyles').injectToPrompt=true;
   s.modPacks=[old];s.getModTableRows(old.id,'distilledStyles').push({id:'a',name:'老一',prompt:'FIRST'},{id:'b',name:'老二',prompt:'SECOND'});
   s.setModActiveTableRow(s.modPacks[0],old.dataSchemas.find(t=>t.id==='distilledStyles'),{id:'b'},{silent:true});
   s.handleModImport({target:{files:[new File([JSON.stringify(pack)],'upgrade.json')]}});
  },{pack,legacy});await waitFor(()=>__s.showConfirm);await c.ev(async()=>{await __s.execConfirm();});await c.delay(450);
  const upgrade=await c.ev(()=>({count:__s.getModTableRows(__s.styleDistiller.id,'distilledStyles').length,version:__s.styleDistiller.version,second:__s.getMergedStylePrompt().includes('SECOND')}));assert.deepEqual(upgrade,{count:2,version:'1.6.0',second:true});pass(legacy?'1.5 原包升级保留旧库第二行':'模拟旧表升级保留第二行',upgrade);
  const backup=await c.ev(async()=>{
   const s=__s,create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;let blob;
   try{
    URL.createObjectURL=value=>{blob=value;return create.call(URL,value);};HTMLAnchorElement.prototype.click=()=>{};
    s.exportBookJson();for(let i=0;i<100&&!s.showConfirm;i++)await new Promise(r=>setTimeout(r,20));await s.execConfirmChoice('backup');
   }finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click;}
   await s.handleImportJson({target:{value:'file',files:[new File([blob],'style-backup.json',{type:'application/json'})]}});
   await s.executeTransfer();if(s.transferError)throw Error(s.transferError);
   return {count:s.getModTableRows(s.styleDistiller.id,'distilledStyles').length,second:s.getMergedStylePrompt().includes('SECOND'),copy:s.currentBookId!=='bookB'};
  });assert.deepEqual(backup,{count:2,second:true,copy:true});pass('全量备份还原新书后保留选择与插件文风库',backup);
  await c.ev(()=>{const s=__s;s.settings.sidebarCollapsed=false;s.currentTab='presets';s.mobileSidebarOpen=true;s.showSettings_modal=false;});await c.delay(350);
  const menu=await c.ev(()=>{const s=__s,sel=document.querySelector('select[aria-label="本书文风"]');const id=s.currentWritingStyleId;const change=val=>{sel.value=val;sel.dispatchEvent(new Event('change'));};change('');const off=!s.getMergedStylePrompt();change(id);return{off,restored:s.getMergedStylePrompt().includes('SECOND')};});assert.deepEqual(menu,{off:true,restored:true});pass('本书文风下拉框可停用并重新选择',menu);
  await require('./v20-native-style-browser.cjs')({c,pass,waitFor,mock,generate,out});
  assert.deepEqual(c.errors,[]);passed=true;
 }finally{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed,mock:true,results,errors:c.errors},null,2));}
};

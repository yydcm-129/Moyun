'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function({c,pass,waitFor,mock,generate,out}) {
  const panel='[data-moyun-modal="favorite-distill"]';
  async function click(selector,prefix='') {
    const pt=await c.ev((selector,prefix)=>{
      const el=[...document.querySelectorAll(selector)].find(e=>e.getClientRects().length && e.textContent.trim().startsWith(prefix));
      if(!el)throw Error('没有按钮 '+selector+prefix);
      el.scrollIntoView({block:'center',behavior:'instant'});
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      return {x,y,h:r.height,hit:el.contains(document.elementFromPoint(x,y)),disabled:!!el.disabled};
    },selector,prefix);
    assert.ok(pt.hit && pt.h>=44 && !pt.disabled,selector+prefix+JSON.stringify(pt));
    for(const type of ['mousePressed','mouseReleased'])await c.send('Input.dispatchMouseEvent',{type,x:pt.x,y:pt.y,button:'left',clickCount:1});
    await c.delay(135);
  }
  function presets(){const s=__s;s.settings.sidebarCollapsed=false;s.currentTab='presets';s.mobileSidebarOpen=true;s.showSettings_modal=false;}
  async function extract(rule,n){
    await c.ev(rule=>{window.__styleRule=rule;__requests.length=0;},rule);
    await click(panel+' footer button');
    await waitFor(()=>!__s.isDistillingStyle);
    const result=await c.ev(()=>({n:__requests.length,body:JSON.stringify(__requests[0]?.messages),latest:{...__s.nativeStyles[0]},chosen:__s.currentWritingStyleId,keys:[...__s.nativeDistill.keys],message:__s.nativeDistill.message}));
    assert.equal(result.n,1);assert.equal(result.latest?.distillRound,n,result.message);
    assert.equal(result.latest.prompt,rule);assert.equal(result.chosen,result.latest.id);assert.deepEqual(result.keys,[]);
    assert.doesNotMatch(result.body,/PRIVATE_EXTERNAL|HIDDEN_BRANCH|GUIDE_PRIVATE|FOREIGN_CLIP/);
    return result;
  }
  async function checkWriting(expected){
    const summary=await generate();assert.equal(summary.requests,1);assert.equal(summary.model,'style-fixture');
    const body=await c.ev(()=>__requests[0].messages.filter(m=>m.role==='system').map(m=>m.content).join('\n'));
    assert.deepEqual(body.match(/INK_[A-Z]+/g),[expected]);assert.match(body,/禁止泛泛抒情/);
    assert.doesNotMatch(body,/GUIDE_PRIVATE|PRIVATE_EXTERNAL|A_CLIP|B_CLIP|HIDDEN_BRANCH/);
    pass('正文只用 '+expected,{model:summary.model,rules:body.match(/INK_[A-Z]+/g),forbidden:true});
  }
  await c.ev(()=>{
    const s=__s;
    for(const id of ['A','B']){
      const favoriteClips=['初雪落在桥面，船夫收起了伞。','天亮前，河水漫过石阶。','HIDDEN_BRANCH'].map((line,i)=>({id:'clip'+i,chapterId:'ch'+i,chapterTitle:['初雪','渡口','支线'][i],branchId:i===2?'side':'main',paragraphIndex:i===0?null:0,snapshot:line+' '+id+'_CLIP_'+i}));
      s.books.push({id:'native'+id,title:'河岸'+id,novel:{title:'河岸'+id,favoriteClips},characters:[],chapters:[]});
    }
    s.switchBook('nativeA');
  });
  await c.ev(mock);await c.ev(presets);await c.delay(450);
  await click('button','从喜欢蒸馏文风');await c.settleAnimations(panel);
  const limits=await c.ev(async panel=>{
    const s=__s,box=document.querySelector(panel);
    await s.importDistillFiles({target:{files:[new File(['PRIVATE_EXTERNAL'],'a.txt')]}});
    const blocked=s.distill.text==='';s.distill.text='PRIVATE_EXTERNAL';
    await s.distillFavoriteStyle();
    return {pack:s.modPacks.length,raw:box.querySelectorAll('textarea,input[type=file]').length,clips:box.querySelectorAll('[data-liked-clips] label').length,blocked,requests:__requests.length};
  },panel);
  assert.deepEqual(limits,{pack:0,raw:0,clips:2,blocked:true,requests:0});pass('无插件仅显示本分支喜欢，拒绝文件和空请求',limits);
  await click(panel+' button','多轮蒸馏');assert.equal(await c.ev(()=>__s.nativeRound.ready),false);
  await click(panel+' button','首轮蒸馏');await click(panel+' [data-liked-clips] label');
  const scope=await c.ev(async panel=>{
    const box=document.querySelector(panel), all=box.querySelector('section label input');
    all.click();await Vue.nextTick();
    const other=[...box.querySelectorAll('[data-liked-clips] label')].find(el=>el.textContent.includes('B_CLIP_0'));
    other.click();await Vue.nextTick();
    const both=__s.nativeRound.material;
    all.click();await Vue.nextTick();
    return {both:/A_CLIP_0/.test(both)&&/B_CLIP_0/.test(both),keys:[...__s.nativeDistill.keys],localOnly:!__s.nativeRound.material.includes('B_CLIP'),requests:__requests.length};
  },panel);
  assert.deepEqual(scope,{both:true,keys:['nativeA:clip0'],localOnly:true,requests:0});pass('跨书混选后关掉其他书，只保留当前书的勾选',scope);
  for(const [width,height] of [[1280,800],[1024,1366],[768,1024],[390,844],[360,800],[740,360],[320,740]]){
    await c.ev(dark=>{if(__s.isDark!==dark)__s.toggleTheme();},width===390||width===1024||width===740);
    await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<1200});
    await c.send('Emulation.setTouchEmulationEnabled',{enabled:width<1200});await c.delay(280);
    const rect=await c.ev(panel=>{
      const box=document.querySelector(panel),body=box.querySelector('.overflow-y-auto'),btn=box.querySelector('footer button'),r=btn.getBoundingClientRect();
      return {h:r.height,overflow:body.scrollWidth-body.clientWidth,bottom:r.bottom,hit:btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    },panel);
    assert.ok(rect.h>=44&&rect.overflow<=1&&rect.hit&&rect.bottom<=height,JSON.stringify(rect));pass('原生蒸馏 '+width+'×'+height,rect);
    if([320,390,1280].includes(width))fs.writeFileSync(path.join(out,'native-'+width+'.png'),Buffer.from((await c.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }
  const one=await extract('INK_FIRST',1);assert.match(one.body,/A_CLIP_0/);assert.doesNotMatch(one.body,/A_CLIP_1|INK_|B_CLIP/);
  pass('首轮只发所选整章，保存后自动选择',{id:one.chosen});
  await click(panel+' [data-liked-clips] label:nth-of-type(2)');
  const second=await extract('INK_SECOND',2);assert.match(second.body,/INK_FIRST/);assert.match(second.body,/禁止泛泛抒情/);assert.match(second.body,/A_CLIP_1/);assert.doesNotMatch(second.body,/A_CLIP_0|B_CLIP/);
  pass('次轮使用首轮规则、禁忌和新段落，保留首轮',{id:second.chosen});
  await c.navigate();await c.ev(mock);assert.equal(await c.ev(()=>__s.currentWritingStyleId),second.chosen);await checkWriting('INK_SECOND');
  await c.ev(()=>__s.openFavoriteDistill());await c.settleAnimations(panel);await click(panel+' button','多轮蒸馏');
  await click(panel+' [data-round-styles] label:nth-of-type(2)');
  await waitFor(()=>!document.querySelector('[data-moyun-region="toast"]'));
  fs.writeFileSync(path.join(out,'native-merge.png'),Buffer.from((await c.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  const merge=await extract('INK_MERGED',3);assert.match(merge.body,/INK_FIRST/);assert.match(merge.body,/INK_SECOND/);assert.doesNotMatch(merge.body,/A_CLIP|B_CLIP/);
  pass('刷新后两份文风合并为第三轮，无原文',{id:merge.chosen});
  await c.ev(async()=>{
    const s=__s;
    for(const row of s.nativeClips)s.removeFavorite(row);
    if(!await s.saveDataNow('验收取消喜欢'))throw Error('取消喜欢后保存失败');
  });
  await c.navigate();await c.ev(mock);
  const kept=await c.ev(()=>({likes:__s.nativeClips.length,rounds:__s.nativeStyles.length,id:__s.currentWritingStyleId}));
  assert.deepEqual(kept,{likes:0,rounds:3,id:merge.chosen});pass('取消本分支全部喜欢并刷新，三轮结果和当前选择保留',kept);
  await checkWriting('INK_MERGED');
  await c.ev(()=>__s.openFavoriteDistill());await c.settleAnimations(panel);
  await click(panel+' header button');await c.ev(()=>__s.switchBook('nativeB'));
  assert.deepEqual(await c.ev(()=>[__s.nativeStyles.length,__s.nativeDistill.bases.length,__s.getMergedStylePrompt()]),[0,0,'']);
  await c.ev(()=>__s.openFavoriteDistill());await c.settleAnimations(panel);await click(panel+' [data-liked-clips] label');
  const b=await extract('INK_RIVER',1);assert.match(b.body,/B_CLIP_0/);assert.doesNotMatch(b.body,/INK_|A_CLIP/);await click(panel+' header button');
  await c.navigate();await c.ev(mock);await checkWriting('INK_RIVER');
  await c.ev(presets);await c.delay(420);await click('summary','复用其他书的文风');
  await c.ev(id=>{const sel=document.querySelector('select[aria-label="其他书的文风"]');sel.value=JSON.stringify(['nativeA',id]);sel.dispatchEvent(new Event('change'));},one.chosen);
  await click('button','复制到本书并使用');await waitFor(()=>__s.getMergedStylePrompt().includes('INK_FIRST'));
  const copied=await c.ev(()=>{const s=__s,style=s.getStyleById(s.currentWritingStyleId);style.prompt='INK_COPY';return {id:style.id,guide:!!style.guide,bases:s.nativeStyles.length};});
  assert.notEqual(copied.id,one.chosen);assert.equal(copied.guide,false);assert.equal(copied.bases,1);
  await c.ev(()=>__s.switchBook('nativeA'));await checkWriting('INK_MERGED');
  await c.ev(id=>__s.selectBookStyle(id),one.chosen);await checkWriting('INK_FIRST');
  await c.ev(()=>__s.switchBook('nativeB'));await checkWriting('INK_COPY');pass('复制后改动互不影响，副本不带原指南',copied);
  const late=await c.ev(async()=>{
    const s=__s;s.openFavoriteDistill();s.nativeDistill.keys=[s.nativeClips[0].key];
    const fetch=window.fetch;let release,signal;window.fetch=async(...args)=>{signal=args[1].signal;await new Promise(r=>{release=r;});return fetch(...args);};
    window.__styleRule='INK_LATE';const old=s.distillFavoriteStyle();for(let i=0;!release && i<150;i++)await new Promise(r=>setTimeout(r,10));
    s.switchBook('nativeA');const busy=s.isDistillingStyle;s.switchBook('nativeB');release();await old;window.fetch=fetch;
    return {busy,aborted:signal?.aborted,open:s.nativeDistill.open,late:s.writingStyles.some(x=>x.prompt==='INK_LATE'),selected:s.getStyleById(s.currentWritingStyleId).prompt};
  });assert.deepEqual(late,{busy:false,aborted:true,open:false,late:false,selected:'INK_COPY'});pass('请求途中切书再切回，旧请求中止，迟到结果丢弃',late);
  // 从阅读页实际收藏段落，验证新收藏可直接用于蒸馏。
  await c.ev(()=>{
    const s=__s;
    s.books.push({id:'heart',title:'夜航',novel:{title:'夜航'},chapters:[],characters:[]});
    s.switchBook('heart');s.settings.sidebarCollapsed=true;
    s.chapters=[{id:'evening',branchId:'main',title:'夜航',content:'上船前，他折起了伞。HEART_YES\n\n船尾有一只木箱。HEART_NO',isExpanded:true,versions:[]}];
  });
  await c.settleAnimations('[data-chapter-favorite]');await click('[data-chapter-favorite]');
  await c.settleAnimations('[data-moyun-modal="confirm"]');
  await c.ev(()=>[...document.querySelectorAll('[data-moyun-modal="confirm"] button')].find(el=>el.textContent.trim()==='段落喜欢').click());
  await waitFor(()=>!document.querySelector('[data-moyun-modal="confirm"]'));
  await click('[data-favorite-paragraph] .moyun-favorite-heart');await c.ev(presets);await c.delay(450);
  await click('button','用喜欢的文字蒸馏');await c.settleAnimations(panel);await click(panel+' [data-liked-clips] label');
  const fromHeart=await extract('INK_HEART',1);
  assert.match(fromHeart.body,/HEART_YES/);assert.doesNotMatch(fromHeart.body,/HEART_NO|INK_|[AB]_CLIP/);
  pass('阅读页点段落喜欢，从喜欢查看进入首轮，只发送刚收藏的一段',{requests:fromHeart.n});
};

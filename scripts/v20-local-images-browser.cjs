'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
module.exports = async function(c) {
  const results = {};
  const check = async (label, fn) => {
    const data = await c.ev(fn);
    console.log(label, data);
    for (const [name,value] of Object.entries(data)) assert.equal(value,true,label+' '+name);
    results[label] = data;
  };
  function fixture() {
    if (__s.showWebUpdateAnnouncement) throw Error('公告未正常关闭');
    window.calls = 0;
    const original = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function(){
      if(this.type!=='file') return original.call(this);
      window.lastInput=this;
    };
    window.choose = (el,color)=>{
      window.lastInput=null; el.click(); if(!lastInput)throw Error('无法选图 '+el.outerHTML.slice(0,150)); pick(lastInput,color);
    };
    window.cards = () => [...document.querySelectorAll('[data-inline-image-key]')];
    window.view = () => {
      const s=__s; s.showSettings_modal=false; s.bookshelfView='book'; s.currentTab='chapters'; s.showOutlineInMain=false; s.showDetailedOutlineInMain=false; s.chapters[0].isExpanded=true;
    };
    window.fetch = async () => { calls++; throw Error('禁止外联'); };
    window.until = async predicate => {
      for (let i=0;i<150;i++) { if (predicate()) return; await new Promise(r=>setTimeout(r,25)); }
      throw Error('等待失败 '+predicate);
    };
    window.photos = ['red','blue','green'].map(color=>{
      const canvas = document.createElement('canvas');
      canvas.width = 96; canvas.height = 128;
      const ctx = canvas.getContext('2d'); ctx.fillStyle=color; ctx.fillRect(0,0,96,128);
      return canvas.toDataURL();
    });
    window.pick = (input,index) => {
      const files = new DataTransfer();
      const bytes = typeof index === 'number' ? Uint8Array.from(atob(photos[index].split(',')[1]),ch=>ch.charCodeAt(0)) : index;
      if (bytes) files.items.add(new File([bytes],'fixture.png',{type:'image/png'}));
      input.files=files.files; input.dispatchEvent(new Event('change',{bubbles:true}));
    };
  }
  await c.ev(fixture);
  await check('cover',async()=>{
    const s=__s;
    s.books.push({id:'pics',novel:{title:'换图测试'},chapters:[{id:'chapter',content:'开头\n[IMG: lake]\n段落\n[IMG: lake]\n结尾',title:'第一章',isExpanded:true}],characters:[{id:'char',name:'阿青',avatarBase64:photos[2]}],coverImage:photos[0]});
    s.loadBook('pics'); s.imageGenEnabled=false; s.imageGenKey='';
    s.openBookEditor('pics'); await Vue.nextTick();
    pick(document.querySelector('[data-book-cover-file]'),1);
    await until(()=>s.bookEditorDraft.coverImage===photos[1]);
    const draftOnly=s.coverImage===photos[0];
    const saved=await s.saveBookEditor();
    const book=s.books.find(b=>b.id==='pics');
    return {draftOnly,saved,current:s.coverImage===photos[1],originalRetained:JSON.stringify(book).includes(photos[0])};
  });
  await check('versions',async()=>{
    const s=__s; view(); await Vue.nextTick();
    const cover=()=>document.querySelector('[data-picture-controls="封面"]');
    cover().querySelector('[aria-label="上一张封面"]').click();
    await until(()=>!s.pictureBusy && s.coverImage===photos[0]);
    choose(cover().querySelector('button'),2);
    await until(()=>!s.pictureBusy && s.coverImage===photos[2]);
    const history=s.coverHistory.before.join()===photos.slice(0,2).join();
    const char=s.structuredCharacters[0]; s.openCharacterWorkbench(char.id); await Vue.nextTick();
    choose(document.querySelector('.moyun-character-editor [data-picture-controls] button'),1);
    await until(()=>!s.pictureBusy && char.avatarBase64===photos[1]);
    s.closeCharacterWorkbench();
    return {history,avatar:char.avatarHistory.before[0]===photos[2],offline:calls===0};
  });
  await check('inline',async()=>{
    const s=__s; view(); await until(()=>cards().length===2);
    const upload = (i,color)=>choose(cards()[i].querySelector('[data-img-action="upload"]'),color);
    for(const [i,color] of [[0,0],[1,2],[0,1]]) {
      upload(i,color); await until(()=>cards()[i].querySelector('img').src===photos[color]);
    }
    cards()[0].querySelector('[data-img-action="previous"]').click();
    await until(()=>cards()[0].querySelector('img').src===photos[0]);
    const separate=cards()[1].querySelector('img').src===photos[2];
    const rec=await ImageStore.get(cards()[0].dataset.cacheKey);
    s.startChapterEdit(0); await until(()=>document.querySelector('[data-insert-picture]'));
    document.querySelector('[aria-label="章节正文与插图标签"]').setSelectionRange(2,2);
    choose(document.querySelector('[data-insert-picture]'),2);
    await until(()=>cards().length===3 && cards()[0].querySelector('img').src===photos[2]);
    s.saveChapterEdit(0); await until(()=>cards().length===3 && cards()[0].dataset.autoGenerate==='false');
    return {separate,history:rec.versions.length===2&&rec.current===0,insert:s.chapters[0].content.startsWith('开头\n[IMG: local-'),offline:calls===0};
  });
  await check('failure',async()=>{
    const s=__s;
    s.openBookEditor('pics'); await Vue.nextTick();
    const file=document.querySelector('[data-book-cover-file]');
    pick(file,null); const cancelled=s.bookEditorDraft.coverImage===photos[2];
    pick(file,'bogus'); await until(()=>s.bookEditorError.includes('解码'));
    pick(file,new Uint8Array(8*1024*1024+1)); await until(()=>s.bookEditorError.includes('8 MB'));
    const unchanged=s.bookEditorDraft.coverImage===photos[2];
    pick(file,0); s.closeBookEditor(); await until(()=>!s.coverReading);
    const closed=s.coverImage===photos[2];
    const original=ImageStore.set; let rejected=false;
    try {
      ImageStore.set=async()=>{rejected=true; throw Error('模拟拒写');};
      choose(cards()[1].querySelector('[data-img-action="upload"]'),2);
      await until(()=>rejected && cards()[1].getAttribute('aria-busy')==='false');
    } finally { ImageStore.set=original; }
    const refused=cards()[1].querySelector('img').src===photos[0];
    const key=cards()[1].dataset.cacheKey;
    s.clearImageCache(); await Vue.nextTick(); await s.execConfirmChoice('confirm');
    const record=await ImageStore.get(key);
    return {cancelled,unchanged,closed,refused,protected:record?.versions.length===2,offline:calls===0,saved:await s.saveDataNow('换图验收')};
  });
  await c.navigate(); await c.ev(fixture);
  await check('refresh',async()=>{
    const s=__s; view(); await until(()=>cards().length===3 && cards().every(el=>el.querySelector('img').src));
    return {cover:s.coverImage===photos[2]&&s.coverHistory.before[0]===photos[0],avatar:s.structuredCharacters[0].avatarHistory.before[0]===photos[2],inline:cards().every((el,i)=>el.querySelector('img').src===photos[[2,0,2][i]]),offline:calls===0};
  });
  for(const [width,height] of [[320,740],[390,844],[1024,1366],[1280,800]]) {
    const mobile=width<=1024;
    await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
    await c.send('Emulation.setTouchEmulationEnabled',{enabled:mobile});
    await check('screen'+width,async()=>{
      const s=__s;view(); await until(()=>cards().length===3);
      const hit=async el=>{
        el.scrollIntoView({block:'center',behavior:'instant'});
        await new Promise(r=>setTimeout(r,250));
        const b=el.getBoundingClientRect();
        const target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
        return b.left>=0 && b.right<=innerWidth+1 && b.height>=44 && el.contains(target) || [b.x,b.y,b.width,b.height,innerWidth,innerHeight,target?.outerHTML.slice(0,105)];
      };
      const cover=await hit(document.querySelector('[data-picture-controls="封面"] button'));
      const inline=await hit(cards()[1].querySelector('[data-img-action="upload"]'));
      s.openCharacterWorkbench(s.structuredCharacters[0].id);await Vue.nextTick();
      const avatar=await hit(document.querySelector('.moyun-character-editor [data-picture-controls] button'));
      s.closeCharacterWorkbench();
      return {cover,inline,avatar,offline:calls===0};
    });
  }
  await check('cleanShare',async()=>{
    const s=__s,create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    const safe={};
    try {
      let blob;
      URL.createObjectURL=function(v){blob=v; return create.call(URL,v);}; HTMLAnchorElement.prototype.click=()=>{};
      for (const option of ['complete','content']) {
        blob=null; s.exportBookJson(); await until(()=>s.showConfirm); await s.execConfirmChoice(option);
        if(s.transferState?.kind==='book-export')await s.executeTransfer();
        const json=await blob.text();
        safe[option]=JSON.parse(json).chapters[0].content.includes('结尾') && !/data:image|avatarHistory|coverHistory|_imageCache/.test(json);
      }
    } finally { URL.createObjectURL=create; HTMLAnchorElement.prototype.click=click; }
    return safe;
  });
  await check('hideRecover',async()=>{
    const s=__s;
    s.openBookEditor('pics'); s.removeBookEditorCover(); await Vue.nextTick();
    const hidden=!s.bookEditorDraft.coverImage && s.coverImage===photos[2];
    s.editDraftPicture(-1); await Vue.nextTick();
    const recovered=s.bookEditorDraft.coverImage===photos[2]; s.closeBookEditor();
    const char=s.structuredCharacters[0];
    await s.commitBookPicture(char,''); const avatarHidden=!char.avatarBase64;
    await s.commitBookPicture(char,-1);
    return {hidden,recovered,avatarHidden,avatarRecovered:char.avatarBase64===photos[1],offline:calls===0};
  });
  await check('restore',async()=>{
    const s=__s,create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
    let blob;
    try {
      URL.createObjectURL=function(v){blob=v; return create.call(URL,v);}; HTMLAnchorElement.prototype.click=()=>{};
      s.exportBookJson(); await until(()=>s.showConfirm); await s.execConfirmChoice('backup');
      if(s.transferState?.kind==='book-export')await s.executeTransfer();
    } finally { URL.createObjectURL=create; HTMLAnchorElement.prototype.click=click; }
    await s.handleImportJson({target:{value:'file',files:[new File([blob],'photos.json',{type:'application/json'})]}});
    await s.executeTransfer(); if(s.transferError)throw Error(s.transferError);
    view(); await until(()=>cards().length===3 && cards().every(el=>el.querySelector('img').src));
    const restored=s.currentBookId!=='pics' && s.coverHistory?.before[0]===photos[0] && s.structuredCharacters[0].avatarHistory.before[0]===photos[2];
    const key=cards()[1].dataset.cacheKey, record=await ImageStore.get(key);
    choose(document.querySelector('[data-picture-controls="封面"] button'),0);
    s.loadBook('pics'); await new Promise(r=>setTimeout(r,150));
    return {restored,inline:record?.versions.length===2&&record.versions[1].base64===photos[1]&&record.versions[1].local===true,isolated:s.coverImage===photos[2]&&!key.startsWith('img_v17_pics:'),offline:calls===0};
  });
  assert.deepEqual(c.errors,[]);
  fs.mkdirSync('.ui-check',{recursive:true});
  fs.writeFileSync('.ui-check/v20-local-images.json',JSON.stringify(results,null,2));
};

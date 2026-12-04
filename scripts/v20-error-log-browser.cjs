'use strict';
const assert=require('node:assert/strict');

module.exports=async function(c){
  const name='错误日志查看';
  try{
    await c.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
    await c.ev(()=>{__s.showSettings_modal=true;__s.activeSettingsTab='changelog';return true;});
    await c.delay(700);
    await c.ev(()=>{document.querySelector('[data-moyun-error-log-open]')?.scrollIntoView({block:'center'});return true;});
    await c.delay(180);
    const entry=await c.ev(()=>{
      const button=document.querySelector('[data-moyun-error-log-open]'),announcement=document.querySelector('[data-moyun-announcement-card]');
      const a=button?.getBoundingClientRect(),e=button&&document.elementFromPoint(a.left+a.width/2,a.top+a.height/2);
      return{button:!!button,above:!!button&&!!announcement&&(button.compareDocumentPosition(announcement)&Node.DOCUMENT_POSITION_FOLLOWING)!==0,height:a?.height,hit:!!button&&(e===button||button.contains(e)),target:e?.tagName+' '+e?.className,top:a?.top,width:innerWidth};
    });
    assert.ok(entry.button&&entry.above&&entry.height>=44&&entry.hit,'错误日志入口的位置或点击尺寸不正确：'+JSON.stringify(entry));

    await c.ev(()=>{
      const input=document.createElement('textarea');input.value='PRIVATE_STORY_SENTINEL';input.setAttribute('aria-label','测试正文');input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.dispatchEvent(new Event('input',{bubbles:true}));
      window.dispatchEvent(new ErrorEvent('error',{message:'PRIVATE_ERROR_MESSAGE',filename:'https://private.invalid/secret.js',lineno:321,colno:7}));
      window.dispatchEvent(new ErrorEvent('error',{message:'PRIVATE_SECOND_ERROR',filename:'https://private.invalid/another.js',lineno:654,colno:3}));
      return true;
    });
    await c.ev(async()=>{
      try{await fetch(location.origin+'/missing-error-log-test?token=PRIVATE_URL_SENTINEL',{method:'POST',body:'PRIVATE_REQUEST_SENTINEL'});}catch{}
      await new Promise(resolve=>setTimeout(resolve,80));return true;
    });
    await c.ev(()=>document.querySelector('[data-moyun-error-log-open]')?.click());
    await c.delay(250);
    const result=await c.ev(async()=>{
      const value=await new Promise((resolve,reject)=>{
        const request=indexedDB.open('NovelWriterV6',1);
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{const db=request.result,tx=db.transaction('kv','readonly'),get=tx.objectStore('kv').get('moyun_error_logs_v1');get.onsuccess=()=>resolve(get.result||[]);get.onerror=()=>reject(get.error);};
      });
      const serialized=JSON.stringify(value),rows=Array.isArray(value)?value:[],list=document.querySelector('[data-moyun-error-log-list]');
      return{rows:rows.map(row=>({code:row.code,at:row.at,kind:row.kind,module:row.module,inputChars:row.inputChars,requestChars:row.requestChars,line:row.line,column:row.column,elapsedMs:row.elapsedMs,status:row.status})),count:rows.length,visible:!!document.querySelector('[data-moyun-error-log-viewer]'),empty:!!document.querySelector('[data-moyun-error-log-empty]'),listText:list?.innerText||'',leaks:['PRIVATE_STORY_SENTINEL','PRIVATE_ERROR_MESSAGE','private.invalid','PRIVATE_URL_SENTINEL','PRIVATE_REQUEST_SENTINEL'].filter(secret=>serialized.includes(secret)),width:innerWidth};
    });
    assert.ok(result.visible&&result.count>=2,'打开入口后没有显示日志列表：'+JSON.stringify(result));
    assert.equal(result.leaks.length,0,'日志中保存了不应持久化的内容：'+JSON.stringify(result.leaks));
    assert.ok(result.rows.every(row=>row.code.startsWith('MYE-')&&Number.isFinite(Date.parse(row.at))),'日志行缺少专属错误代码或时间');
    assert.ok(result.rows.some(row=>row.kind==='JS'&&row.inputChars==='PRIVATE_STORY_SENTINEL'.length&&row.line===321&&row.column===7),'脚本错误没有记录输入字符数和安全的代码位置：'+JSON.stringify(result.rows));
    assert.ok(result.rows.some(row=>row.kind==='HTTP_404'&&row.status===404&&row.requestChars==='PRIVATE_REQUEST_SENTINEL'.length&&row.elapsedMs>=0),'HTTP 错误缺少状态、请求字符数或耗时');
    assert.ok(result.listText.includes('MYE-'),'页面没有显示错误代码');

    await c.ev(async()=>{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__copiedErrorLogs=value;}}});
      document.querySelector('[data-moyun-error-log-copy-single]')?.click();
      await new Promise(resolve=>setTimeout(resolve,80));
      return true;
    });
    const singleCopy=await c.ev(()=>({text:window.__copiedErrorLogs||'',codes:[...document.querySelectorAll('[data-moyun-error-log-row]')].map(row=>row.querySelector('[data-moyun-error-log-code]')?.textContent.trim()).filter(Boolean)}));
    const singleCode=singleCopy.codes[0];
    assert.ok(singleCode&&singleCopy.text.includes('错误代码：'+singleCode)&&singleCopy.text.includes('时间：'),'单条复制没有包含所点日志的代码和时间');
    assert.ok(singleCopy.codes.slice(1).every(code=>!singleCopy.text.includes(code)),'单条复制意外包含其他日志');
    assert.ok(!['PRIVATE_STORY_SENTINEL','PRIVATE_ERROR_MESSAGE','PRIVATE_SECOND_ERROR','private.invalid','PRIVATE_URL_SENTINEL','PRIVATE_REQUEST_SENTINEL'].some(secret=>singleCopy.text.includes(secret)),'单条复制包含敏感内容');

    const multiCopy=await c.ev(async()=>{
      const boxes=[...document.querySelectorAll('[data-moyun-error-log-select]')],expected=boxes.slice(0,2).map(box=>box.closest('[data-moyun-error-log-row]')?.querySelector('[data-moyun-error-log-code]')?.textContent.trim()).filter(Boolean);
      boxes.slice(0,2).forEach(box=>box.click());
      await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      document.querySelector('[data-moyun-error-log-copy-selected]')?.click();
      await new Promise(resolve=>setTimeout(resolve,80));
      return{text:window.__copiedErrorLogs||'',expected,selected:__s.selectedErrorLogCodes.length,allCodes:[...document.querySelectorAll('[data-moyun-error-log-code]')].map(node=>node.textContent.trim())};
    });
    assert.equal(multiCopy.expected.length,2,'浏览器样例未生成足够的日志供多选复制');
    assert.ok(multiCopy.expected.every(code=>multiCopy.text.includes(code))&&multiCopy.selected===2,'多选复制没有完整包含已选日志：'+JSON.stringify(multiCopy));
    assert.ok(multiCopy.allCodes.filter(code=>!multiCopy.expected.includes(code)).every(code=>!multiCopy.text.includes(code)),'多选复制包含了未选日志');
    assert.ok(!['PRIVATE_STORY_SENTINEL','PRIVATE_ERROR_MESSAGE','PRIVATE_SECOND_ERROR','private.invalid','PRIVATE_URL_SENTINEL','PRIVATE_REQUEST_SENTINEL'].some(secret=>multiCopy.text.includes(secret)),'多选复制包含敏感内容');

    await c.ev(async()=>{document.querySelector('[data-moyun-error-log-copy]')?.click();await new Promise(resolve=>setTimeout(resolve,80));return true;});
    const copied=await c.ev(()=>window.__copiedErrorLogs||'');
    assert.ok(copied.includes('错误代码：MYE-')&&copied.includes('时间：')&&copied.includes('HTTP 状态：404'),'复制全部日志缺少代码或诊断字段');

    for(const width of [320,1280]){
      await c.send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width<768});await c.delay(100);
      const layout=await c.ev(()=>{const button=document.querySelector('[data-moyun-error-log-open]'),r=button?.getBoundingClientRect(),hit=r&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),copy=document.querySelector('[data-moyun-error-log-copy-single]'),copyRect=copy?.getBoundingClientRect();return{width:innerWidth,height:r?.height,hit:!!button&&(hit===button||button.contains(hit)),singleCopyHeight:copyRect?.height,hasMulti:!!document.querySelector('[data-moyun-error-log-copy-selected]'),overflow:document.documentElement.scrollWidth>innerWidth};});
      assert.ok(layout.height>=44&&layout.hit&&layout.singleCopyHeight>=44&&layout.hasMulti&&!layout.overflow,'错误日志入口或复制操作在 '+width+'px 下不可读或无法点击：'+JSON.stringify(layout));
    }
    await c.ev(()=>{document.querySelector('[data-moyun-error-log-clear]')?.click();return true;});await c.delay(120);
    await c.ev(()=>{const modal=document.querySelector('[data-moyun-modal="confirm"]');[...(modal?.querySelectorAll('button')||[])].find(button=>button.textContent.trim()==='清空')?.click();return true;});await c.delay(180);
    const cleared=await c.ev(()=>({count:__s.errorLogEntries.length,visible:!!document.querySelector('[data-moyun-error-log-empty]')}));
    assert.deepEqual(cleared,{count:0,visible:true},'清空日志确认后状态未更新：'+JSON.stringify(cleared));
    console.log('PASS '+name+' '+JSON.stringify({entry,recorded:result.count,copies:['single','selected-multiple','all'],privacy:'no content, stack, URL, or key',responsive:[320,1280],clear:true}));
  }catch(error){console.error('FAIL '+name+' '+(error?.stack||error));throw error;}
};

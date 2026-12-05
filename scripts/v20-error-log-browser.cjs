'use strict';
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs'),path=require('node:path');

module.exports=async function(c){
  const name='错误日志查看';
  let server;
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

    let responseMode='http400'; const requests=[];
    const errorBody=()=>JSON.stringify({error:{code:400,message:'thinking 参数在官方接口中不兼容；保留错误原文\nEND_ERROR_TEXT',credential:'fixture-secret-key'}});
    server=http.createServer((req,res)=>{
      res.setHeader('Access-Control-Allow-Origin','*'); res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization');
      if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
      let raw='';req.on('data',chunk=>raw+=chunk);req.on('end',()=>{requests.push({mode:responseMode,body:JSON.parse(raw)});
        res.writeHead(responseMode==='http400'?400:200,{'Content-Type':['wire400','multiple'].includes(responseMode)?'text/event-stream':'application/json'});
        res.end(responseMode==='multiple'?[1,2].map(n=>'data: '+JSON.stringify({choices:[{message:{content:'END_MULTIPLE_'+n}}]})+'\n\n').join(''):responseMode==='wire400'?'data: '+errorBody()+'\n\n':errorBody());
      });
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const baseUrl='http://127.0.0.1:'+server.address().port+'/v1';
    await c.ev(async baseUrl=>{
      const s=__s,id='error-diagnostic-book',body='诊断长正文与对话\n'.repeat(3000)+'END_FULL_CHAPTER';
      s.books.push({id,novel:{title:'错误诊断模拟书',worldView:'PRESET_NOT_BODY'},chapters:[{id:'diagnostic-chapter',branchId:'main',title:'模拟正文',content:body}],characters:[]});
      s.loadBook(id);s.modPacks.forEach(m=>m.enabled=false);
      const created=s.createConnectionProfile({name:'本地诊断接口',templateId:'openai-compatible',baseUrl,defaultModel:'fixture-summary',apiKey:'fixture-secret-key',lastTest:{status:'ok'}});
      if(!created.ok)throw Error(created.reason);s.connectionCenter.defaultProfileId=created.profile.id;s.connectionCenter.moduleRoutes={};
      s.memoryLibrary=s.normalizeMemoryLibrary({settings:{enabled:true,autoSummarize:false,classicProfileId:created.profile.id,classicConcurrency:1},memories:[],groups:[]});
      s.settings.geminiTestInput=false;s.settings.preventTruncation=false;s.nsfwSettings.enabled=false;
      await Vue.nextTick();
      window.__originalDiagnosticURL=URL.createObjectURL;
      Object.defineProperty(URL,'createObjectURL',{configurable:true,value:blob=>{window.__diagnosticBlob=blob;return 'blob:diagnostic-test';}});
      window.__originalDiagnosticClick=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download.endsWith('.json')){window.__diagnosticFile=this.download;return;}return window.__originalDiagnosticClick.call(this);};
    },baseUrl);
    const diagnosticCodes=[];
    for(const mode of ['http400','json400','wire400','multiple']){
      responseMode=mode;
      const data=await c.ev(async mode=>{
        const s=__s;s.memoryFailures={};await s.runMemoryBackfill();
        const rows=await ErrorLog.list();const row=rows.find(row=>row.kind===(mode==='multiple'?'API':'HTTP_400'));
        if(!row)throw Error('实际补录失败没有留下对应错误记录');
        const bundle=await ErrorLog.exportRows([row.code]);
        return{row,log:bundle.logs[0],error:s.memoryProgress.error,busy:s.memoryProgress.busy};
      },mode);
      assert.equal(data.row.status,mode==='http400'?400:200);assert.equal(data.row.apiStatus,mode==='multiple'?undefined:400);
      assert.equal(data.row.module,'记忆');assert.equal(data.busy,false);assert.match(data.error,mode==='multiple'?/非流式接口返回多个响应/:/400/);
      assert.match(data.log.diagnostic.request.bodyText,/END_FULL_CHAPTER/);
      assert.match(data.log.diagnostic.response.bodyText,mode==='multiple'?/END_MULTIPLE_1[\s\S]*END_MULTIPLE_2/:/END_ERROR_TEXT/);
      assert.equal(JSON.stringify(data.log).includes('fixture-secret-key'),false);
      diagnosticCodes.push(data.row.code);
    }
    assert.equal(requests.length,4,'400和非流式多段响应不应自动补录重试');
    assert.ok(requests.every(row=>row.body.messages.some(message=>message.content.includes('END_FULL_CHAPTER'))));
    await c.ev(async codes=>{await __s.openErrorLogViewer();__s.selectedErrorLogCodes=codes.slice(0,2);__s.showSettings_modal=true;__s.activeSettingsTab='changelog';await Vue.nextTick();},diagnosticCodes);
    for(const scope of ['single','selected','all']){
      const exported=await c.ev(async scope=>{
        const button=document.querySelector('[data-moyun-error-log-export-'+scope+']');button.click();
        for(let n=0;n<100&&!window.__diagnosticBlob;n++)await new Promise(r=>setTimeout(r,20));
        const blob=window.__diagnosticBlob;window.__diagnosticBlob=null;
        return{data:JSON.parse(await blob.text()),file:window.__diagnosticFile};
      },scope);
      assert.ok(exported.file.endsWith('.json'));assert.equal(exported.data.format,'moyun-error-log');
      assert.equal(exported.data.logs.length,scope==='single'?1:scope==='selected'?2:(await c.ev(()=>__s.errorLogEntries.length)));
      assert.equal(JSON.stringify(exported.data).includes('fixture-secret-key'),false);
    }

    for(const width of [320,1280]){
      await c.send('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width<768});await c.delay(100);
      const layout=await c.ev(()=>{const button=document.querySelector('[data-moyun-error-log-open]'),r=button?.getBoundingClientRect(),hit=r&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),copy=document.querySelector('[data-moyun-error-log-copy-single]'),copyRect=copy?.getBoundingClientRect();return{width:innerWidth,height:r?.height,hit:!!button&&(hit===button||button.contains(hit)),singleCopyHeight:copyRect?.height,hasMulti:!!document.querySelector('[data-moyun-error-log-copy-selected]'),overflow:document.documentElement.scrollWidth>innerWidth};});
      assert.ok(layout.height>=44&&layout.hit&&layout.singleCopyHeight>=44&&layout.hasMulti&&!layout.overflow,'错误日志入口或复制操作在 '+width+'px 下不可读或无法点击：'+JSON.stringify(layout));
    }
    for(const width of [320,360,768,1024,1280])for(const dark of [false,true]){
      await c.send('Emulation.setDeviceMetricsOverride',{width,height:width===1024?1366:800,deviceScaleFactor:1,mobile:width<768});
      await c.ev(async dark=>{if(__s.isDark!==dark)__s.toggleTheme();await Vue.nextTick();document.querySelector('[data-moyun-error-log-export-all]').scrollIntoView({block:'center'});},dark);
      await c.delay(180);
      const geometry=await c.ev(()=>{const button=document.querySelector('[data-moyun-error-log-export-all]'),r=button.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{height:r.height,hit:button===hit||button.contains(hit),overflow:document.documentElement.scrollWidth>innerWidth+1};});
      assert.ok(geometry.height>=44&&geometry.hit&&!geometry.overflow,'JSON导出按钮不可用：'+JSON.stringify({width,dark,geometry}));
    }
    const downloads=path.resolve(__dirname,'../.ui-check/error-log-json');fs.mkdirSync(downloads,{recursive:true});
    await c.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
    const beforeFiles=new Set(fs.readdirSync(downloads));
    await c.ev(()=>{URL.createObjectURL=window.__originalDiagnosticURL;HTMLAnchorElement.prototype.click=window.__originalDiagnosticClick;document.querySelector('[data-moyun-error-log-export-all]').click();});
    let downloaded;for(let n=0;n<100&&!downloaded;n++){await c.delay(50);downloaded=fs.readdirSync(downloads).find(name=>!beforeFiles.has(name)&&name.endsWith('.json'));}
    assert.ok(downloaded,'浏览器未保存JSON文件');
    const saved=JSON.parse(fs.readFileSync(path.join(downloads,downloaded),'utf8'));
    assert.ok(saved.logs.some(row=>row.diagnostic?.request?.bodyText?.includes('END_FULL_CHAPTER')));
    assert.equal(JSON.stringify(saved).includes('fixture-secret-key'),false);
    await c.ev(()=>{document.querySelector('[data-moyun-error-log-clear]')?.click();return true;});await c.delay(120);
    await c.ev(()=>{const modal=document.querySelector('[data-moyun-modal="confirm"]');[...(modal?.querySelectorAll('button')||[])].find(button=>button.textContent.trim()==='清空')?.click();return true;});await c.delay(180);
    const cleared=await c.ev(()=>({count:__s.errorLogEntries.length,visible:!!document.querySelector('[data-moyun-error-log-empty]')}));
    assert.deepEqual(cleared,{count:0,visible:true},'清空日志确认后状态未更新：'+JSON.stringify(cleared));
    console.log('PASS '+name+' '+JSON.stringify({entry,recorded:result.count,copies:['single','selected-multiple','all'],summaryCopy:'no content, stack, URL, or key',responsive:[320,1280],clear:true}));
    console.log('PASS 完整JSON诊断导出 '+JSON.stringify({modes:['HTTP400','HTTP200-JSON400','HTTP200-SSE400','HTTP200-multiple'],requests:requests.length,exports:['single','selected','all'],nativeDownload:true,responsive:[320,360,768,1024,1280],themes:['light','dark'],completeBody:true,credentialsFiltered:true}));
  }catch(error){console.error('FAIL '+name+' '+(error?.stack||error));throw error;}
  finally{if(server)await new Promise(resolve=>server.close(resolve));}
};

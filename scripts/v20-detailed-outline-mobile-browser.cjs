'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function(c){
  const out=path.resolve(__dirname,'../.ui-check/v20-detailed-outline-mobile');fs.mkdirSync(out,{recursive:true});
  const results=[];let passed=false;
  async function check(name,run){try{const data=await run();results.push({name,data});console.log('PASS',name);return data;}catch(error){results.push({name,error:String(error.stack||error)});throw error;}}
  async function paint(){await c.ev(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
  async function shot(name){const image=await c.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image.data,'base64'));}
  try{
    await c.ev(()=>{const s=__s;s.mobileSidebarOpen=false;s.currentTab='outline';s.showSettings_modal=false;s.showOutlineInMain=false;s.showDetailedOutlineInMain=true;s.splitScreen=false;s.detailedOutlineViewMode='all';s.settings.detailedOutlineAutoCollapse=false;s.chapterOutlines=[{id:'v20-mobile-outline',chapterNo:1,title:'第1章 · 手机展开与编辑验收',content:'手机端细纲展开与编辑测试文字。主角在旧港发现一封旧信，沿线索找到废弃灯塔。',isExpanded:true,history:[]}];});
    await c.ev(()=>Vue.nextTick());await c.delay(260);await paint();
    const scenarios=[{width:320,height:740,dark:false},{width:360,height:740,dark:true},{width:390,height:844,dark:false},{width:768,height:1024,dark:true},{width:1024,height:1366,dark:false,touch:true},{width:1280,height:800,dark:true}];
    for(const scenario of scenarios){
      const {width,height,dark,touch=false}=scenario,name=width+'x'+height+'-'+(dark?'dark':'light');
      await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});
      await c.send('Emulation.setTouchEmulationEnabled',{enabled:touch,...(touch?{maxTouchPoints:1}:{})});
      await c.ev(({dark})=>{if(__s.isDark!==dark)__s.toggleTheme();__s.detailedOutlineControlsCollapsed=true;window.dispatchEvent(new Event('resize'));},{dark});
      await c.ev(()=>Vue.nextTick());await paint();
      if(width<768){
        const collapsed=await check(name+'手机控制区默认收起且入口可展开',async()=>{
          const state=await c.ev(()=>{const root=document.querySelector('[data-moyun-workbench="detailed-outline"]'),bar=root?.querySelector('.moyun-do-rangebar'),toggle=root?.querySelector('.moyun-do-controls-toggle'),content=root?.querySelector('.moyun-do-rangebar-content'),scroll=root?.querySelector('.moyun-do-scroll'),box=node=>node?.getBoundingClientRect().toJSON();return{collapsed:__s.detailedOutlineControlsCollapsed,expanded:toggle?.getAttribute('aria-expanded'),label:toggle?.getAttribute('aria-label'),toggle:box(toggle),range:box(bar),contentDisplay:content&&getComputedStyle(content).display,scroll:box(scroll)};});
          assert.equal(state.collapsed,true,JSON.stringify(state));assert.equal(state.expanded,'false',JSON.stringify(state));assert.equal(state.contentDisplay,'none',JSON.stringify(state));assert.ok(state.toggle.height>=44&&state.range.height<=52,JSON.stringify(state));return state;
        });
        if(width===320)await shot(name+'-collapsed');
        await c.ev(()=>document.querySelector('[data-moyun-workbench="detailed-outline"] .moyun-do-controls-toggle')?.click());await c.ev(()=>Vue.nextTick());await paint();
        await check(name+'手机控制区可以展开',async()=>{const state=await c.ev(()=>{const root=document.querySelector('[data-moyun-workbench="detailed-outline"]'),bar=root?.querySelector('.moyun-do-rangebar'),toggle=root?.querySelector('.moyun-do-controls-toggle'),content=root?.querySelector('.moyun-do-rangebar-content'),box=node=>node?.getBoundingClientRect().toJSON();return{collapsed:__s.detailedOutlineControlsCollapsed,expanded:toggle?.getAttribute('aria-expanded'),contentDisplay:content&&getComputedStyle(content).display,range:box(bar)};});assert.equal(state.collapsed,false,JSON.stringify(state));assert.equal(state.expanded,'true',JSON.stringify(state));assert.notEqual(state.contentDisplay,'none',JSON.stringify(state));assert.ok(state.range.height>collapsed.range.height+40,JSON.stringify(state));return state;});
      }
      const state=await check(name+'细纲标题栏、展开字体与编辑区域',async()=>{
        await c.ev(()=>document.querySelector('[data-story-field=content]')?.scrollIntoView({block:'center',behavior:'instant'}));await paint();
        const data=await c.ev(()=>{const root=document.querySelector('[data-moyun-workbench="detailed-outline"]'),header=root?.querySelector('.moyun-wb-header'),heading=root?.querySelector('.moyun-wb-heading'),title=root?.querySelector('.moyun-wb-title'),branch=root?.querySelector('[data-branch-entry]'),actions=root?.querySelector('.moyun-wb-header-actions'),back=root?.querySelector('.moyun-wb-back-writing'),close=root?.querySelector('.moyun-wb-icon-btn'),range=root?.querySelector('.moyun-do-rangebar'),request=root?.querySelector('.moyun-do-request-control'),requestLabel=request?.querySelector('.moyun-do-compact-label'),requestSelect=request?.querySelector('select'),textarea=root?.querySelector('[data-story-field="content"]'),scroll=root?.querySelector('.moyun-do-scroll'),box=node=>node?.getBoundingClientRect().toJSON();return{exists:!!root,expanded:__s.chapterOutlines[0]?.isExpanded,header:box(header),heading:box(heading),title:box(title),branch:box(branch),actions:box(actions),back:box(back),close:box(close),range:box(range),request:{control:box(request),label:box(requestLabel),select:box(requestSelect)},textarea:box(textarea),scroll:box(scroll),font:textarea&&getComputedStyle(textarea).fontSize,subtitle:root?.querySelector('.moyun-wb-subtitle')&&getComputedStyle(root.querySelector('.moyun-wb-subtitle')).display,overflow:document.documentElement.scrollWidth>innerWidth+1,viewport:{width:innerWidth,height:innerHeight}};});
        assert.ok(data.exists&&data.expanded,JSON.stringify(data));
        if(width<768){
          assert.ok(data.header.height<=60,JSON.stringify(data));
          assert.ok(Math.abs((data.title.top+data.title.height/2)-(data.branch.top+data.branch.height/2))<3,JSON.stringify(data));
          assert.ok(Math.abs((data.heading.top+data.heading.height/2)-(data.actions.top+data.actions.height/2))<3,JSON.stringify(data));
          assert.ok(data.heading.right<=data.actions.left+1,JSON.stringify(data));
          assert.equal(data.subtitle,'none');assert.equal(data.font,'15px');
          assert.ok(Math.abs((data.request.label.top+data.request.label.height/2)-(data.request.select.top+data.request.select.height/2))<2,JSON.stringify(data.request));
          assert.ok(data.back.height>=44&&data.close.width>=44&&data.close.height>=44,JSON.stringify(data));
        }else{assert.notEqual(data.subtitle,'none');assert.equal(data.font,'14.5px');}
        assert.equal(data.overflow,false,JSON.stringify(data));
        assert.ok(data.textarea.top>=data.scroll.top-1&&data.textarea.bottom<=data.scroll.bottom+1,JSON.stringify(data));
        return data;
      });
      if(width===320||width===1280)await shot(name);
      if(width===320){
        const edited=await c.ev(()=>{const field=document.querySelector('[data-story-field="content"]');field.value='手机端细纲可正常修改';field.dispatchEvent(new Event('input',{bubbles:true}));return __s.chapterOutlines[0].content;});
        assert.equal(edited,'手机端细纲可正常修改');results.push({name:'320px 手机编辑细纲正文',data:{characters:edited.length}});console.log('PASS','320px 手机编辑细纲正文');
        const expandedTop=state.scroll.top;await c.ev(()=>document.querySelector('[data-moyun-workbench="detailed-outline"] .moyun-do-controls-toggle')?.click());await c.ev(()=>Vue.nextTick());await paint();
        const folded=await check('320px 收起控制区后细纲内容上移',async()=>{const data=await c.ev(()=>{const root=document.querySelector('[data-moyun-workbench="detailed-outline"]'),toggle=root?.querySelector('.moyun-do-controls-toggle'),content=root?.querySelector('.moyun-do-rangebar-content'),scroll=root?.querySelector('.moyun-do-scroll');return{expanded:toggle?.getAttribute('aria-expanded'),contentDisplay:content&&getComputedStyle(content).display,scrollTop:scroll?.getBoundingClientRect().top};});assert.equal(data.expanded,'false',JSON.stringify(data));assert.equal(data.contentDisplay,'none',JSON.stringify(data));assert.ok(data.scrollTop<expandedTop-40,JSON.stringify({expandedTop,...data}));return{expandedTop,...data};});
        await c.ev(()=>document.querySelector('[data-moyun-workbench="detailed-outline"] .moyun-do-controls-toggle')?.click());await c.ev(()=>Vue.nextTick());await paint();
        await check('320px 重新展开后控制区和细纲可见',async()=>{const data=await c.ev(()=>{const root=document.querySelector('[data-moyun-workbench="detailed-outline"]'),toggle=root?.querySelector('.moyun-do-controls-toggle'),content=root?.querySelector('.moyun-do-rangebar-content');return{expanded:toggle?.getAttribute('aria-expanded'),contentDisplay:content&&getComputedStyle(content).display};});assert.equal(data.expanded,'true',JSON.stringify(data));assert.notEqual(data.contentDisplay,'none',JSON.stringify(data));return data;});
      }
    }
    assert.deepEqual(c.errors,[]);assert.deepEqual(c.logs.filter(x=>x.type==='error'),[]);passed=true;
  }finally{fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({passed,results,errors:c.errors,consoleErrors:c.logs.filter(x=>x.type==='error')},null,2));}
};

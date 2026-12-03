'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const {fn}=require('./v19-branch-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../source/moyun.single.html'),'utf8');
function persistence(){
 let pending;const calls=[],c={requestedLibraryWrite:4,completedLibraryWrite:4,debounce:callback=>{pending=callback;return()=>{};},persistLibraryNow:reason=>{calls.push(reason);return Promise.resolve(true);}};
 vm.createContext(c);const start=source.indexOf('    const _saveDebounced = debounce('),end=source.indexOf('    /* 同步当前书籍数据',start);
 assert.ok(start>=0&&end>start);vm.runInContext(source.slice(start,end),c);c.fireDebounce=()=>pending();return{c,calls};
}
test('立即保存已包含当前修改，旧延迟任务不再重复写入',async()=>{
 const {c,calls}=persistence();c.saveData();await c.saveDataNow('明确保存');c.completedLibraryWrite=c.requestedLibraryWrite;c.fireDebounce();assert.deepEqual(calls,['明确保存']);
});
test('立即保存后又有新输入，延迟任务仍保存新内容',async()=>{
 const {c,calls}=persistence();await c.saveDataNow('明确保存');c.completedLibraryWrite=c.requestedLibraryWrite;c.saveData();c.fireDebounce();assert.deepEqual(calls,['明确保存','防抖保存']);
});
test('立即保存未完成或失败，延迟任务仍可重试',async()=>{
 const {c,calls}=persistence();c.persistLibraryNow=reason=>{calls.push(reason);return Promise.resolve(false);};await c.saveDataNow('失败保存');c.fireDebounce();assert.deepEqual(calls,['失败保存','防抖保存']);
});
function imageEditor(){
 const reads=[],c={Map,getChapterParagraphs:row=>{reads.push(row.content);return[{raw:row.content}];},scheduleCachedImageLoad(){},inlineImageMarkup:(_ch,_i,tag,occurrence)=>'['+tag+':'+occurrence+']'};
 vm.createContext(c);vm.runInContext(fn('replaceInlineImageTags')+'\n'+fn('renderChapterImageEditor'),c);return{c,reads};
}
test('无插图的长正文编辑不调用段落或Markdown解析',()=>{
 const {c,reads}=imageEditor(),ch={content:'正文'.repeat(5000),isEditing:true,tempContent:'新正文'.repeat(5000)};assert.equal(c.renderChapterImageEditor(ch,0),'');assert.equal(reads.length,0);
});
test('输入插图标签时仍读取最新草稿，重复标签顺序不变',()=>{
 const {c,reads}=imageEditor(),ch={content:'旧正文',isEditing:true,tempContent:'新正文 [IMG: rain] 接着 [img: rain]'};
 assert.equal(c.renderChapterImageEditor(ch,0),'[rain:0][rain:1]');assert.deepEqual(reads,[ch.tempContent]);assert.equal(ch.content,'旧正文');
});

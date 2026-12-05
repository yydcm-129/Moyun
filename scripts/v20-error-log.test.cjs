'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, '../source/moyun.single.html'), 'utf8');
const start = source.indexOf('const ErrorLog = (() => {');
const marker = '})();';
const end = source.indexOf(marker, start) + marker.length;
assert.ok(start >= 0 && end > marker.length, '源文件中应存在错误日志模块');
const moduleSource = source.slice(start, end) + '\nglobalThis.errorLogUnderTest = ErrorLog;';

function makeHarness(initialStore) {
  const stored = initialStore || Object.create(null), writes = [], windowHandlers = Object.create(null), documentHandlers = Object.create(null);
  let clock = 1800000000000, perfClock = 0;
  let fetchBehavior = async () => ({ ok:true, status:200 });
  const NativeDate = Date;
  class TestDate extends NativeDate { static now() { return ++clock; } }
  const win = {
    addEventListener(name, callback) { (windowHandlers[name] ||= []).push(callback); },
    fetch: (...args) => fetchBehavior(...args)
  };
  const doc = { addEventListener(name, callback) { (documentHandlers[name] ||= []).push(callback); } };
  const context = {
    DB: {
      async get(key, options) { assert.equal(options?.strict,true,'读取错误日志不得回退到 localStorage'); return stored[key] || null; },
      async delete(key) { delete stored[key]; },
      async set(key, value, options) {
        writes.push({ key, options });
        assert.equal(options?.strict, true, '错误日志必须只写 IndexedDB，不回退 localStorage');
        stored[key] = JSON.parse(JSON.stringify(value));
      }
    },
    window:win,
    document:doc,
    location:{ href:'https://moyun.test/' },
    console:{ error() {} },
    performance:{ now() { return ++perfClock; } },
    Date:TestDate,
    URL, Response, Headers, Request, TextDecoder, TextEncoder,
    setTimeout
  };
  vm.runInNewContext(moduleSource, context, { filename:'moyun-error-log.js' });
  return { api:context.errorLogUnderTest, stored, writes, windowHandlers, documentHandlers, win, setFetchBehavior(fn) { fetchBehavior = fn; } };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('概要只记录状态和统计，JSON 诊断另存；地址凭据被过滤', async () => {
  const h = makeHarness();
  h.setFetchBehavior(async () => ({ ok:false, status:400 }));
  await h.win.fetch('https://private.example/v1/embeddings?key=secret', { method:'POST', body:'正文与密钥不应写入日志' });
  await settle();
  const [row] = await h.api.list();
  assert.equal(row.kind, 'HTTP_400');
  assert.equal(row.status, 400);
  assert.equal(row.module, '记忆');
  assert.equal(row.requestChars, '正文与密钥不应写入日志'.length);
  assert.equal(typeof row.elapsedMs, 'number');
  assert.match(row.code, /^MYE-HTTP_400-/);
  assert.deepEqual(Object.keys(row).sort(), ['at','code','column','count','elapsedMs','inputChars','kind','line','module','requestChars','status','apiStatus','hasDiagnostic'].sort());
  const serialized = JSON.stringify(h.stored.moyun_error_logs_v1);
  for (const secret of ['正文与密钥不应写入日志', 'private.example', 'secret', 'stack', 'message']) assert.equal(serialized.includes(secret), false);
  const full = JSON.stringify(await h.api.exportRows());
  assert.equal(full.includes('key=secret'),false);
});

test('按请求主机和路径分类，不把 OpenAI 请求误认成 NovelAI 生图', async () => {
  const h = makeHarness();
  h.setFetchBehavior(async () => ({ ok:false, status:400 }));
  await h.win.fetch('https://api.openai.com/v1/chat/completions', { method:'POST', body:'{}' });
  await h.win.fetch('https://api.novelai.net/ai/generate-image', { method:'POST', body:'{}' });
  await settle();
  const rows = await h.api.list();
  assert.equal(rows[1].module, 'AI请求');
  assert.equal(rows[0].module, '生图');
});

test('输入只保留字符数，密码字段不计数；主动 AbortError 不记为失败', async () => {
  const h = makeHarness();
  const textarea = { tagName:'TEXTAREA', value:'只统计长度，不保留正文', isContentEditable:false, getAttribute:()=>null, closest:()=>null };
  h.documentHandlers.input[0]({ target:textarea });
  await h.api.record({ kind:'JS', module:'编辑器' });
  await settle();
  assert.equal((await h.api.list())[0].inputChars, textarea.value.length);
  const password = { tagName:'INPUT', type:'password', value:'sk-secret', getAttribute:()=>null, closest:()=>null };
  h.documentHandlers.input[0]({ target:password });
  await h.api.record({ kind:'JS', module:'设置' });
  await settle();
  assert.equal((await h.api.list())[0].inputChars, null);
  h.setFetchBehavior(async () => { const error = new Error('cancelled'); error.name = 'AbortError'; throw error; });
  await assert.rejects(h.win.fetch('/v1/chat/completions', { method:'POST', body:'do not store' }), { name:'AbortError' });
  await settle();
  assert.equal((await h.api.list()).length, 2);
});

test('捕获脚本、Promise、Vue、控制台、资源与网络错误类别', async () => {
  const h = makeHarness();
  for (const name of ['error','unhandledrejection']) h.windowHandlers[name].forEach(listener => listener(name === 'error' ? { target:h.win,line:123,colno:9 } : { reason:new Error('private message') }));
  h.windowHandlers.unhandledrejection.forEach(listener => listener({ reason:{ name:'AbortError' } }));
  h.api.record({ kind:'VUE', module:'界面组件' });
  h.api.record({ kind:'CONSOLE', module:'应用提示' });
  h.api.record({ kind:'NETWORK', module:'AI请求' });
  h.api.record({ kind:'RESOURCE', module:'页面运行' });
  await settle();
  const kinds = new Set((await h.api.list()).map(row => row.kind));
  for (const kind of ['JS','PROMISE','VUE','CONSOLE','NETWORK','RESOURCE']) assert.ok(kinds.has(kind), kind);
  assert.equal((await h.api.list()).some(row => row.kind === 'APP'), false);
});

test('最多保留最新 50 条，清空后持久记录为空', async () => {
  const h = makeHarness();
  await h.api.record({ kind:'JS', module:'页面运行' });
  const oldestCode = (await h.api.list())[0].code;
  for (let index=0; index<55; index++) await h.api.record({ kind:'JS', module:index % 2 ? '页面运行' : '编辑器' });
  const rows = await h.api.list();
  assert.equal(rows.length, 50);
  assert.equal(rows.some(row => row.code === oldestCode), false);
  assert.equal(h.stored.moyun_error_logs_v1.length, 50);
  assert.equal(await h.api.clear(), true);
  assert.equal((await h.api.list()).length, 0);
  assert.deepEqual(h.stored.moyun_error_logs_v1, []);
});

test('JSON 导出保留完整请求、响应、输入与操作，但移除凭据；概要不加载正文', async () => {
  const h = makeHarness(), fullText = '完整正文与预设\n'.repeat(4000) + '正文结束标记';
  h.documentHandlers.input[0]({ target:{ tagName:'TEXTAREA', value:fullText, getAttribute:()=>null, closest:()=>null } });
  h.setFetchBehavior(async () => Response.json({error:{message:'官方服务不可用：' + fullText}},{status:503}));
  await h.win.fetch('https://example.test/v1/chat/completions?key=private-key', {
    method:'POST', headers:{Authorization:'Bearer private-key'},
    body:JSON.stringify({model:'fixture',messages:[{role:'system',content:'完整预设'},{role:'user',content:fullText}],api_key:'private-key'})
  });
  const [summary] = await h.api.list();
  assert.equal(summary.kind,'HTTP_503');
  assert.equal(JSON.stringify(summary).includes(fullText),false);
  const bundle = await h.api.exportRows([summary.code]);
  assert.equal(bundle.logs.length,1);
  const detail = bundle.logs[0].diagnostic;
  assert.equal(JSON.parse(detail.request.bodyText).messages[1].content,fullText);
  assert.equal(detail.input.text,fullText);
  assert.equal(JSON.parse(detail.response.bodyText).error.message,'官方服务不可用：' + fullText);
  assert.ok(detail.actions.some(row=>row.type==='input'));
  assert.equal(JSON.stringify(bundle).includes('private-key'),false);
  assert.equal(h.stored.moyun_error_logs_v1[0].diagnostic,undefined);
  await h.api.clear();
  assert.equal(Object.keys(h.stored).filter(key=>key.startsWith('moyun_error_log_detail_v1:')).length,0);
});

test('HTTP 200 中的 API 400 也入库，保留分片原文与真实 HTTP 状态', async () => {
  const h = makeHarness();
  h.setFetchBehavior(async () => Response.json({error:{code:400,message:'thinking 参数被接口拒绝'}}));
  const response = await h.win.fetch('/v1/chat/completions',{method:'POST',body:'{"model":"fixture"}'});
  h.api.appendResponse(response,'data: {"error":');
  h.api.appendResponse(response,'{"code":400,"message":"thinking 参数被接口拒绝"}}\n\n');
  await h.api.failResponse(response,Object.assign(new Error('API 400: thinking 参数被接口拒绝'),{status:400,code:'api-payload'}));
  const rows = await h.api.list();
  assert.equal(rows.length,1);
  assert.equal(rows[0].kind,'HTTP_400');
  assert.equal(rows[0].status,200);
  assert.equal(rows[0].apiStatus,400);
  const data = await h.api.exportRows([rows[0].code]);
  assert.match(data.logs[0].diagnostic.response.bodyText,/data:.*thinking/);
  assert.match(data.logs[0].diagnostic.error.message,/thinking/);
});

test('成功请求不持久化正文，旧日志导出明确表示没有原文', async () => {
  const h = makeHarness();
  h.setFetchBehavior(async () => Response.json({choices:[]}));
  const response = await h.win.fetch('/v1/chat/completions',{body:'只在请求期间暂存'});
  h.api.appendResponse(response,'正常响应');
  h.api.finishResponse(response);
  assert.equal((await h.api.list()).length,0);
  await h.api.record({kind:'JS',module:'页面运行'});
  const bundle = await h.api.exportRows();
  assert.equal(bundle.logs[0].diagnostic,null);
  assert.ok(bundle.logs[0].diagnosticNote);
});

test('完整诊断刷新后保留，淘汰与清空同时删除原文，不重复重写旧诊断', async () => {
  const h=makeHarness();
  h.setFetchBehavior(async()=>Response.json({error:{message:'原文末尾'}},{status:400}));
  await h.win.fetch('/v1/chat/completions',{method:'POST',body:'完整上下文'});
  const code=(await h.api.list())[0].code,detailKey='moyun_error_log_detail_v1:'+code;
  const reopened=makeHarness(h.stored);
  assert.equal((await reopened.api.exportRows([code])).logs[0].diagnostic.request.bodyText,'完整上下文');
  for(let n=0;n<50;n++)await h.api.record({kind:'JS',module:'编辑器',message:'模拟异常'+n});
  assert.equal(h.stored[detailKey],undefined);
  assert.equal(Object.keys(h.stored).filter(key=>key.startsWith('moyun_error_log_detail_v1:')).length,50);
  assert.equal(h.writes.filter(row=>row.key===detailKey).length,1);
  await h.api.clear();
  assert.equal(Object.keys(h.stored).filter(key=>key.startsWith('moyun_error_log_detail_v1:')).length,0);
});

test('并发失败保留各自的请求、响应和发起时输入，过滤响应中的凭据', async()=>{
  const h=makeHarness();let first;
  h.setFetchBehavior(async(_,init)=>init.body==='请求甲'?await new Promise(resolve=>first=resolve):Response.json({error:{message:'响应乙'}}));
  const enter=text=>h.documentHandlers.input[0]({target:{tagName:'TEXTAREA',value:text,getAttribute:()=>null,closest:()=>null}});
  enter('输入甲');const pending=h.win.fetch('/v1/chat/completions',{body:'请求甲',headers:{'x-goog-api-key':'gemini-secret'}});
  enter('输入乙');const second=await h.win.fetch('/v1/chat/completions',{body:'请求乙'});
  h.api.appendResponse(second,'响应乙');await h.api.failResponse(second,Object.assign(new Error('乙失败'),{status:400}));
  first(Response.json({error:{message:'响应甲 gemini-secret'}},{status:503}));await pending;
  const data=await h.api.exportRows();
  const a=data.logs.find(row=>row.diagnostic.request.bodyText==='请求甲'),b=data.logs.find(row=>row.diagnostic.request.bodyText==='请求乙');
  assert.equal(a.diagnostic.input.text,'输入甲');assert.equal(b.diagnostic.input.text,'输入乙');
  assert.match(a.diagnostic.response.bodyText,/响应甲/);assert.equal(b.diagnostic.response.bodyText,'响应乙');
  assert.equal(JSON.stringify(data).includes('gemini-secret'),false);
});

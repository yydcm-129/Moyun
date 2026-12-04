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

function makeHarness() {
  const stored = Object.create(null), writes = [], windowHandlers = Object.create(null), documentHandlers = Object.create(null);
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
    URL,
    setTimeout
  };
  vm.runInNewContext(moduleSource, context, { filename:'moyun-error-log.js' });
  return { api:context.errorLogUnderTest, stored, writes, windowHandlers, documentHandlers, win, setFetchBehavior(fn) { fetchBehavior = fn; } };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('记录 HTTP 状态、模块、字符数和耗时，但不保留请求内容或地址', async () => {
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
  assert.deepEqual(Object.keys(row).sort(), ['at','code','column','count','elapsedMs','inputChars','kind','line','module','requestChars','status'].sort());
  const serialized = JSON.stringify(h.stored);
  for (const secret of ['正文与密钥不应写入日志', 'private.example', 'secret', 'stack', 'message']) assert.equal(serialized.includes(secret), false);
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

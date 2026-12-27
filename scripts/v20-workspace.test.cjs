'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const scripts = require('../package.json').scripts;

test('维护入口的相对链接、命令和脚本必须存在',()=>{
  for (const file of ['README.md','AGENTS.md','docs/REGRESSION.md','docs/ONLINE_VERSION_USER_GUIDE.md']) {
    const content = read(file);
    for (const [,href] of content.matchAll(/\]\(([^\s)]+)\)/g)) {
      if (/^(?:https?:|mailto:|#)/.test(href)) continue;
      const target = path.resolve(root,path.dirname(file),decodeURIComponent(href.split('#')[0]));
      assert.ok(fs.existsSync(target),file+' 缺少 '+href);
    }
    for (const [,name] of content.matchAll(/npm(?:\.cmd)? run ([\w:-]+)/g)) assert.ok(scripts[name],file+' 未定义命令 '+name);
    for (const [,name] of content.matchAll(/node (?:--test )?(scripts\/[\w.-]+\.cjs)/g)) assert.ok(fs.existsSync(path.join(root,name)),name);
  }
});

test('正文抢救、协议和存储回归必须从标准测试入口可达',()=>{
  const gate = read('scripts/gate.cjs');
  for (const file of ['ai-protocol-regression.cjs','v20-storage-browser.cjs','structure-audit.cjs']) assert.ok(gate.includes('scripts/'+file),file);
  const [node,runner,flag] = scripts['test:recovery'].split(' ');
  assert.equal(node,'node');assert.equal(flag,'--recovery');
  assert.ok(gate.includes("'"+runner+"', '"+flag+"'"));
  assert.ok(read(runner).includes("includes('"+flag+"')"));
  assert.ok(read(runner).includes('v20-recovery-browser.cjs'));
});

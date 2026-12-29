'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'source/moyun.single.html'), 'utf8');
const constants = source.slice(source.indexOf('const MOYUN_PROJECT_INTRO ='), source.indexOf('function deepClone(o)'));
const setup = source.slice(source.indexOf('    const projectIntro = MOYUN_PROJECT_INTRO;'), source.indexOf('    function openConfirm(cfg, cb)'));
const history = '114c9be c1f277 b0d000 350fa1 8abdf43 d82c533 c703975 3411176 e965e03 be72a7a b87cc10 0226e65 a5b0535 778c6e2 b79385d 6606aea 9ebde75 87e115e e931e9d'.split(' ');
const list = new Function(constants + ';return WEB_UPDATE_ANNOUNCEMENTS;')();

function app(seen = {}, width = 360, singleNotice = false) {
  const records = new Map(Object.entries(seen));
  const storage = {getItem:key=>records.get(key) ?? null,setItem:(key,value)=>records.set(key,value)};
  const testConstants = singleNotice ? constants.slice(0, constants.indexOf('const WEB_UPDATE_ANNOUNCEMENTS =')) + 'const WEB_UPDATE_ANNOUNCEMENTS = [' + JSON.stringify(list[0]) + '];const WEB_UPDATE_ANNOUNCEMENT = WEB_UPDATE_ANNOUNCEMENTS[0];' + constants.slice(constants.indexOf('const WEB_UPDATE_ANNOUNCEMENT_SEEN_KEY =')) : constants;
  const state = new Function('ref', 'computed', 'nextTick', 'localStorage', 'window', 'ErrorLog', testConstants + setup + ';return {openWebUpdateAnnouncement,dismissWebUpdateAnnouncement,getPendingWebAnnouncement,viewEarlierAnnouncement,viewNewerAnnouncement,startWebAnnouncementSwipe,finishWebAnnouncementSwipe,webUpdateAnnouncement,webAnnouncementBrowseMode,webAnnouncementIndex,webAnnouncementScroll,webAnnouncementLive,showWebUpdateAnnouncement,isFirstRunGuide,canViewEarlierAnnouncement,canViewNewerAnnouncement};')(
    value=>({value}), getter=>({get value(){return getter();}}), callback=>callback?.(), storage, {innerWidth:width}, {subscribe:()=>()=>{},record:()=>{}}
  );
  return {state,records};
}

test('1229 notice leads the list and all historical notices retain their exact original objects', () => {
  assert.equal(list.length, history.length + 8);
  assert.equal(list[0].id,'web-2026-12-29-1229-local-images');
  assert.equal(list[0].title,'1229追加更新');
  assert.equal(list[0].acknowledge,'我知道了');
  assert.equal(list[0].publishedAt,'2026-12-29');
  assert.doesNotMatch(JSON.stringify(list[0]),/v0[.]0[.]/);
  for(const text of ['封面','角色立绘','正文插图','无需生图密钥','保留原图','光标处','全量备份'])assert.ok(JSON.stringify(list[0]).includes(text));
  const prior=execFileSync('git',['-C',root,'show','8874fb7:source/moyun.single.html'],{encoding:'utf8',maxBuffer:12*1024*1024});
  assert.deepEqual(list.slice(1),new Function(prior.slice(prior.indexOf('const MOYUN_PROJECT_INTRO ='),prior.indexOf('function deepClone(o)'))+';return WEB_UPDATE_ANNOUNCEMENTS;')());
  assert.equal(list[1].title,'1227追加更新');
  assert.equal(list[2].id, 'web-2026-12-18-1218-native-style-distiller');
  assert.equal(list[2].title, '1218更新');
  assert.equal(list[2].publishedAt, '2026-12-18');
  assert.doesNotMatch(JSON.stringify(list[2]), /v0\.0\.(19|20)/);
  const currentNotice=JSON.stringify(list[2]);
  for(const item of ['喜欢蒸馏文风','多轮蒸馏','合并','每本书有自己的文风','复制其他书','取消原来的喜欢','卸载蒸馏器','外部范文','TXT','Markdown','JSONL','30000 字','20 MB'])assert.ok(currentNotice.includes(item),item);
  assert.equal(list[3].id, 'web-2026-12-06-1206-all-updates');
  assert.equal(list[3].title, '1206更新');
  assert.equal(list[3].publishedAt, '2026-12-06');
  assert.match(JSON.stringify(list[3].sections.find(section=>section.key==='error-log-1206')),/分享前请先检查/);
  assert.equal(list[4].id, 'web-2026-12-03-1203-memory-repair');
  assert.equal(list[4].title, '1203更新');
  assert.equal(list[4].publishedAt, '2026-12-03');
  const previous=execFileSync('git',['-C',root,'show','7c79920:source/moyun.single.html'],{encoding:'utf8',maxBuffer:12*1024*1024});
  const previousConstants=previous.slice(previous.indexOf('const MOYUN_PROJECT_INTRO ='),previous.indexOf('function deepClone(o)'));
  assert.deepEqual(list[7],new Function(previousConstants+';return WEB_UPDATE_ANNOUNCEMENTS[0];')());
  const v20=execFileSync('git',['-C',root,'show','73bee71:source/moyun.single.html'],{encoding:'utf8',maxBuffer:12*1024*1024});
  assert.deepEqual(list[6],new Function(v20.slice(v20.indexOf('const MOYUN_PROJECT_INTRO ='),v20.indexOf('function deepClone(o)'))+';return WEB_UPDATE_ANNOUNCEMENTS[0];')());
  const settingsRelease=execFileSync('git',['-C',root,'show','97f8496:source/moyun.single.html'],{encoding:'utf8',maxBuffer:12*1024*1024});
  assert.deepEqual(list[5],new Function(settingsRelease.slice(settingsRelease.indexOf('const MOYUN_PROJECT_INTRO ='),settingsRelease.indexOf('function deepClone(o)'))+';return WEB_UPDATE_ANNOUNCEMENTS[0];')());
  assert.equal(new Set(list.map(item=>item.id)).size, list.length);
  history.forEach((commit,index) => {
    const original = execFileSync('git', ['-C',root,'show',commit+':source/moyun.single.html'], {encoding:'utf8',maxBuffer:12*1024*1024});
    const start = original.indexOf('const WEB_UPDATE_ANNOUNCEMENT = Object.freeze({');
    const end = original.indexOf(String.fromCharCode(10) + '});', start) + 4;
    assert.ok(start >= 0 && end > start, commit);
    const expected = new Function(original.slice(start,end) + ';return WEB_UPDATE_ANNOUNCEMENT;')();
    assert.deepEqual(list[index + 8], expected, commit);
  });
});

test('one available notice disables both directions without errors', () => {
  const {state:s} = app({},360,true);
  s.openWebUpdateAnnouncement(true);
  assert.equal(s.canViewEarlierAnnouncement.value,false);
  assert.equal(s.canViewNewerAnnouncement.value,false);
  s.viewEarlierAnnouncement();s.viewNewerAnnouncement();
  assert.equal(s.webAnnouncementIndex.value,0);
  assert.equal(s.webUpdateAnnouncement.value.id,list[0].id);
});

test('first browser sees guide without paging, then latest; reading old notices only marks latest seen', () => {
  const {state:s,records} = app();
  assert.equal(s.openWebUpdateAnnouncement(), true);
  assert.equal(s.isFirstRunGuide.value, true);
  s.viewEarlierAnnouncement();
  assert.equal(s.webAnnouncementIndex.value, 0);
  s.dismissWebUpdateAnnouncement();
  assert.equal(s.isFirstRunGuide.value, false);
  assert.equal(s.webUpdateAnnouncement.value.id, list[0].id);
  for(let i=0;i<list.length+2;i++)s.viewEarlierAnnouncement();
  assert.equal(s.webAnnouncementIndex.value, list.length-1);
  assert.equal(s.canViewEarlierAnnouncement.value, false);
  s.dismissWebUpdateAnnouncement();
  assert.equal(records.get('moyun_web_update_announcement_seen'), list[0].id);
  assert.equal(s.getPendingWebAnnouncement(), null);
});

test('browse starts latest, preserves read status, resets scroll, and announces page changes', () => {
  const {state:s,records} = app({'moyun_web_update_announcement_seen':'older-unread-id'});
  s.openWebUpdateAnnouncement(true);
  assert.equal(s.webAnnouncementBrowseMode.value, true);
  assert.equal(s.canViewNewerAnnouncement.value, false);
  s.webAnnouncementScroll.value = {scrollTop:240};
  s.viewEarlierAnnouncement();
  assert.equal(s.webAnnouncementScroll.value.scrollTop, 0);
  assert.equal(s.webAnnouncementLive.value, '公告 2/'+list.length+'：'+list[1].title);
  s.dismissWebUpdateAnnouncement();
  assert.equal(records.get('moyun_web_update_announcement_seen'), 'older-unread-id');
  s.openWebUpdateAnnouncement(true);
  assert.equal(s.webAnnouncementIndex.value, 0);
  assert.equal(s.webUpdateAnnouncement.value.id, list[0].id);
});

test('swipe requires horizontal distance and ignores vertical or desktop gestures', () => {
  const swipe = (s,x,y) => {s.startWebAnnouncementSwipe({touches:[{clientX:100,clientY:100}]});s.finishWebAnnouncementSwipe({changedTouches:[{clientX:100+x,clientY:100+y}]});};
  const {state:s} = app();
  s.openWebUpdateAnnouncement(true);
  swipe(s,49,0); assert.equal(s.webAnnouncementIndex.value,0);
  swipe(s,60,40); assert.equal(s.webAnnouncementIndex.value,0);
  swipe(s,50,10); assert.equal(s.webAnnouncementIndex.value,1);
  swipe(s,-50,0); assert.equal(s.webAnnouncementIndex.value,0);
  const {state:desktop} = app({},1280);
  desktop.openWebUpdateAnnouncement(true); swipe(desktop,90,0);
  assert.equal(desktop.webAnnouncementIndex.value,0);
});

# 1203 手机细纲控制区折叠验收

- `local-gate-report.json`：完整本地 `npm.cmd run gate:browser` 报告，34/34 全部 PASS，失败与跳过均为 0。
- `mobile-results.json`：细纲专项 15 项通过，含 320px 默认折叠、展开、编辑、再次折叠并验证正文区域上移、重新展开；360px 与 390px 手机；768px、1024px 触屏平板、1280px 桌面回归。浏览器和控制台错误均为 0。
- `320x740-collapsed.png`、`320x740-expanded.png`：手机折叠与展开效果。
- `public-browser-results.json`、`public-320x740-*.png`：部署后公测站专项回归的结果与截图。
- `public-stale-cache-first-attempt.json`：首轮未带版本参数命中旧HTML时的失败记录；加版本参数后专项通过。
- 公测 Pages #64 / run `47536951860`、deployment `8311523442` 均对应代码提交 `52381d29e3dbc4facbe794882c63ac7ccccdca8a`。
- 样例内容为合成细纲，未调用 AI 接口或访问用户书籍。

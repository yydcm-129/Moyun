# 墨韵回归验收矩阵

工作目录为仓库根目录。使用 Node.js 24 和已安装的 Edge。PowerShell 禁止运行 npm.ps1 时直接使用 `npm.cmd`。无需安装额外依赖。改模板后先构建、检查生成脚本语法并跑结构审计，再打开页面。浏览器用例使用临时配置和本地 HTTP，不接触真实书架和付费模型。

| 改动 | 开发阶段最快复现 | 必须检查的结果 |
| --- | --- | --- |
| 流式、普通 JSON、协议适配 | `npm run test:ai` | 分包、UTF-8、心跳、额外字段、截断、拒绝、空回和坏帧。校验正文和实际发送次数 |
| 中断稿、连接、错误日志、生图 | `npm run test:recovery` | 同一包先写 4800 字再损坏，检查 1 次请求、0 个新章节、刷新不丢字、分支隔离、单连接非流式、应用提示关联、图片真实解码 |
| 本机换图与图片历史 | `node scripts/v19-outline-review-browser.cjs --local-images` | 旧图换新再切回、重复标签、无密钥零请求、损坏及超限、拒写、刷新、切书、清缓存、全量恢复、四尺寸命中 |
| 书库、版本和快照 | `node --test scripts/v20-close-save.test.cjs` 与 `node scripts/v20-storage-browser.cjs --samples 5` | 第 1 章刚编辑就关页，重复 5 次。读数据库原文，验证闲置零写、拒写回滚、快照按需读取和导出 |
| 模板和移动端 | `npm run audit` 与 `npm run gate:browser` | DOM 层级、卡片宽度、末段滚动、明暗两主题、44px 命中、工具栏收缩、触屏平板和恢复桌面 |
| 公告、文档、发布脚本 | `node --test scripts/v19-announcement.test.cjs scripts/v20-workspace.test.cjs` | 旧公告逐对象相等，当前公告内容与已读刷新，站点和反馈链接、命令可用，核心回归已登记 |

## 交付检查

1. `npm run build`、`node --check assets/js/moyun.js`、`npm run audit`、`npm run gate`、`npm run gate:browser`。检查每一步输出和退出码。后一次运行会替换 `.ui-check/gate-report.json`，不要用普通报告覆盖浏览器证据。不要在同一目录并发运行两套门禁。
2. 每个修复留下可复现的输入和失败断言。协议测试使用逐字节、同包、悬挂连接三种条件。浏览器用例要读 DOM、数据库或请求记录。测试过期时，修复夹具后仍要验证同一个用户结果。禁止靠缩小样本、跳过或仅断言提示语来变绿。
3. 新增 `scripts/v20-*.test.cjs` 自动参加普通门禁。新增浏览器脚本要在 `scripts/gate.cjs` 注册，沿用隔离浏览器，在异常路径也释放资源。公开报告保留样例、窗口、断言、失败原因和回滚点。
4. 按[部署流程](DEPLOYMENT.md)核对授权与目标。只发布公测时执行 `npm run gate:release -- --site public`。记录推送提交、Pages 构建、线上文件字节和浏览器回执。正式发布另需明确确认。未实际覆盖的真机、站点或计费场景要单列。

# v0.0.20 可共享验收证据

本目录只归档隔离浏览器中的合成数据与检查结果。真实作品、凭据、日常浏览器档案和CPU采样文件不入库。完整方法、输入、限制及数据回滚见[检测报告](../../V0.0.20_TEST_REPORT.md)。路径中的个人工作区和临时档案目录已替换；性能报告只删去冗长重复探针，保留断言、实际写入键、数据量及每次测量。

- `performance-baseline.json`：开工前旧版、相同固定样例9次。其`passed=false`包含旧版不满足新行为的预期失败，不能当作新版失败，也不代表旧版通过新标准。
- `performance-final.json`：最终源码9次比较，19项断言；含每次样本、中位数、P95、来源指纹、增量保存、懒加载备份与事务中断结果。
- `performance-prior-failure.json`：此前启动改善未达30%的失败摘要；不以旧的好结果替换失败。最终旧/新版紧邻重测，样例和断言保持不变。
- `gate-complete.json`、`gate-publish-date.json`：完整31步浏览器门禁，以及1128公告变更后的10步普通门禁。
- `gate-native-prior-failure.json`：第一次完整浏览器门禁中最后一项进程异常退出的原始记录；原因未定位，不计通过。
- `memory-local.json`、`snapshot-local.json`、`branch-context-date.json`、`settings-search-date.json`、`release-local-date.json`、`performance-current.json`：隔离浏览器与本地mock结果；文件标明各自断言数和限制。
- `date-specific-browser.log`：公告实际发布日期变为1128后，入口、分支和角色批量功能的专项通过日志。
- `phone-character-long-name.png`、`tablet-settings-dark.png`：390宽手机超长角色名与1024×1366平板设置截图。两者是本机Edge视口模拟，不是实体设备照片。

线上补充证据文件：`public-candidate-pages.json`记录目标账号、Pages来源与实际构建；`public-release-gate.json`及两个`public-*-details.json`记录公测55项发布门禁、7个启动文件指纹及桌面/入口/平板结果。`public-memory.json`是公测HTTPS页面内的22项合成记忆测试，真实服务端口已拦截；`public-memory-prior-failure.log`保留首次滚动点击未命中的原始失败，`public-memory-animation-prior-failure.log`保留动画期间43.988px的原始失败；`public-memory.log`为调整等待方式后完整通过记录。`public-characters.log`记录公测站100角色保存与13个尺寸/主题场景。`gate-receipt.json`记录回执更新后的普通门禁与结构审计。候选`3f2ef87f12fc138e59ca41ccb65c7b490a07cb03`已部署，2026-11-28核对Pages构建ID`1409164296`状态built，线上门禁完成。

证据反映本机Edge对公测HTTPS的模拟视口和mock请求；不会证明真实服务商、iOS/厂商真机或用户200.7MB备份。

`public-postdocs-gate-prior-failure.json/.log`保留回执提交后的文件指纹CDP超时；`public-postdocs-release-gate.json`记录并行读取修正后的整轮55/55通过。`public-postdocs-release-results.json`、`public-postdocs-tablet-results.json`及对应`.log`分别保存入口25项和平板30项的详细证据，实际线上基准为`0f2805794371c87f62679a1c5691737eaa01d5a7`，8个资源均匹配Git字节。最终收尾提交的部署回执另保留在本机`.ui-check/release-gate/`并随最终交付说明引用。

1203错误日志专项证据：error-log-unit.log记录脱敏、分类、保存上限和清空单测5/5；error-log-browser.log记录320px手机与1280px桌面入口、合成HTTP错误、复制脱敏和清空结果；error-log-standard-gate.json为最后分类修正后的10步普通门禁摘要。完整34步浏览器门禁在最后分类修正前全部通过；修正后重新运行错误日志浏览器专项、普通门禁、结构审计、构建和单测。完整限制见V0.0.20_ERROR_LOG_REPORT.md。

1203错误日志复制补充：`error-log-copy-browser.log`记录隔离 Edge 内单条、两条多选及复制全部的结果、未选日志排除和 320/1280px 布局；`error-log-copy-gate-summary.json`为本地 34 步门禁精简结果。浏览器使用合成错误，不包含实际用户日志或书稿。公测部署后的 55 项门禁证据另以 `public-error-log-copy-*` 命名。

1203公测发布证据：`public-error-log-release-gate.json`为整轮 `gate:release` 汇总；`public-error-log-release-results.json`与 `public-error-log-tablet-results.json`分别保留桌面／入口25项与平板30项断言及资源指纹，两个 `.log` 保存执行输出。全部55项通过、失败／跳过均为0。`public-error-log-release-metadata-failure.*`保留仓库元信息回执语言不匹配的测试失败；`public-error-log-release-fetch-failure.*`保留一次浏览器内并发资源读取失败。后续门禁只调整回执来源校验与资源校验执行位置，保留HTTP 200和候选SHA-256断言，没有降低验收要求。功能候选为 `1f77730c914ab0189fc4bdf23226b895c0d47490`，Pages构建 `47268473800` 成功；真实最终提交后的再验收结果见本机 `.ui-check/release-gate/`。

文档回执提交对应的 Pages 构建 `8ada660a51d1fe918a0091504a7b67d5a7927fd8` 成功。其后一次浏览器发布门禁在启动文件并发读取阶段遇到60秒网络超时，整轮如实判失败并保存在 `public-error-log-final-fetch-timeout.*`。随后独立从同一公测 URL 下载8个资源，全部HTTP 200、SHA-256与候选字节一致，耗时约23秒；实测输出见 `public-error-log-resource-fetch-probe.json`。为降低并发请求造成的不稳定，资源校验改为逐个下载、失败时报告具体文件、不自动重试；最终提交后的公测门禁结果记录在本机 `.ui-check/release-gate/`。

提交 `166a994c0c29c6ed76666dd9ede36283139b0bd5` 后，对应的逐文件复验明确发现 `assets/js/moyun.js` 单次下载超过60秒并保留在 `public-error-log-moyun-js-timeout.*`。既有隔离浏览器记录显示该主脚本曾耗时约111秒；因此只把这一主脚本的单次下载等待设为180秒，其他文件仍为60秒。没有自动重试，最终 Pages 构建需重新运行完整公测门禁。

最终复验补充：`public-error-log-pre-final-*`记录180秒线上资源超时与桌面/手机入口检查结果；`public-error-log-slow-resource-observation.json`记录同一公测主脚本HTTP 200、2,755,318字节、293,448毫秒，探测未计算SHA，不构成资源匹配结论。`public-error-log-tablet-runner-failure.*`保留固定端口冲突时的真实失败，`public-error-log-tablet-live-dynamic-ports.json`与两张截图记录改为随机CDP/服务端口后的公测平板30/30通过。门禁资源等待现提高到360秒；必须在部署后重跑整套55项，成功日志另行追加。
1203 最终复验与恢复证据：`public-error-log-truncated-remote-commit.json`记录远端不完整树 `7cf2d1e`、Pages #51 失败及其恢复提交；`public-error-log-vue-wait-failure.*`与`public-error-log-resource-timeout.*`保留两次未通过的最终复验。`public-error-log-final-gate.json`、`public-error-log-final-release-details.json`、`public-error-log-final-tablet-details.json`和对应日志记录恢复树上的线上55/55通过：入口与桌面/手机25项，触屏平板与电脑恢复30项；入口及7个启动资源HTTP 200且SHA匹配。`public-error-log-final-pages-build.json`记录 Pages #54、部署 SHA 与完整树哈希。失败结果未计入通过；本地Edge视口模拟不等同于实体iOS或厂商真机。

# 1221 等待与性能证据

本目录只包含合成书、模拟接口、浏览器测量和检测输出。没有真实书稿、密钥或真实模型调用。源码 ZIP 的完整代码没有复制到仓库。

日志统一保存为 UTF-8，并清理行尾空白，错误消息和事件顺序保留。

- browser-gate.json 和 browser-gate.log 保存最终完整门禁的步骤、退出码和结果。
- unit-gate.json 和 unit-gate.log 保存最终普通门禁。protocol.log 包含四协议及终止行为检查。
- wait-results.json 保存新开关、手动停止、刷新恢复与无 MOD 角色几何断言。waiting-*.png 和 settings-infinite-wait-320.png 为对应界面截图。
- performance.json 保存 21 组浏览器采样。inputChars 为合成书字数，historyChars 与 promptChars 为实际请求中的历史及消息字数。full-input 场景明确提高预算并关闭单章裁剪。
- performance-initial.json 保存第一次通过的 21 组浏览器采样。
- comparison.json 保存同一 SSE 离线回放、单次真实文本清理和输出 Token 预算。它没有模拟服务商推理或完整逐帧绘制。
- protocol-terminal-before.log 保存完成标记缺失问题的修复前复现。protocol-terminal-timeout-before.log 保存收尾阶段被短超时打断的修复前复现。
- initial-*-failure.* 与 earlier-browser-gate.* 保留夹具错误或中途检测结果。它们不计入最终通过结果。
- review.json 保存最终运行文件校验值及范围检查。

具体命令、场景、限制和回滚位置见[本轮报告](../../V0.0.20_WAIT_PERFORMANCE_1221_REPORT.md)。

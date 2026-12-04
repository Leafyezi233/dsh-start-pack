# pp-build：代码工具返回后的上下文缺字段

## 现象与范围

Windows nightly 有用户反馈：在同一个 pp-build 会话中，内层 read 显示成功后报 `Cannot read properties of undefined (reading 'length')`（`UNKNOWN`），没有开始第二步。没有该环境的安装构建号、外层工具事件或错误堆栈。

在 DSH 0.2.2-rc.5 的真实会话循环中，测试在外层 `tool/result` 写回之后去掉一个字面量上下文的 `text`，可以重现同样的报错和事件顺序。异常来自 [DSH 的 `renderContextSections()`](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/core/system-prompt/src/index.ts#L337-L344)。普通带或不带 `return` 的 PTC 调用能继续；没有证据表明原 Windows 机器缺的是同一个上下文字段。

## 本次改动

只在 pp-build 原生提示词组装入口处理字面量上下文。对于 DSH 的两项可选信息（实现源码位置 `harness:source`、Web GUI 地址 `app:web-surface`），若 `text` 缺失，用原生支持的空字符串表示无信息，记录字段名并继续。合法输入保持不变，其他预设不受影响。

如果缺失的是审批、沙箱、工作目录等必需信息，或是未知的第三方项目，**不猜测、不绕过、不发送下一次模型请求**；报错标出字段名，不打印上下文正文。非字符串且非缺失的可选值也不被默默吞掉。未改工具权限、工具结果或模型选择。

## 回归

- `npm test`：177 项测试通过。
- `node test/integration/pp-build-context-boundary.mjs /path/to/dsh-0.2.2-rc.5-install`：真实 DSH Linux Web、独立临时 profile、模拟模型。测试普通读取、同会话第二轮长文件读取、可选信息缺失仍进入第二步、沙箱上下文缺失时停在下一次模型请求之前。未访问真实模型或用户文件。
- 对照原 PowerPack `0f01e77` 的相同注入：可选信息缺失时，内层和外层工具结果均成功，随后抛出原始 `undefined.length`，没有第二步。此分支在相同注入下可以继续。

这不是原 Windows 反馈的结案。若仍出现旧报错，采集失败回合中同一 call ID 的内层 `tool/ptc-dispatch`、外层 `tool/result`、第二个 `step/start` 是否出现，以及 `agent/error` 的原始堆栈即可；不用提交对话正文、文件、令牌或其他内容。

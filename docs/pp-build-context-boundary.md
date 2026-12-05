# pp-build：DSH 0.2.2-rc.5 宿主参考补丁（非插件修复）

## 状态

本仓库仅存放一份 **DSH 宿主参考补丁**，替代早期在 PowerPack 组装钩子里按名字补空的方案。补丁不进入插件安装包，不会自动修改已安装的 DSH；只更新 PowerPack 不会应用它。

已有隔离验证覆盖工具返回后、下一步组装或请求前刷新时的缺失上下文。Windows Desktop 0.2.2-rc.5 另有一份报告，首轮在 `step/start` 前就失败。该报告的根因未确认，这份补丁不视为修复，也不据此关闭反馈。

原候选只清理了第一份组装快照。DSH 在发送请求前还会根据有效注册重新读取上下文，第二次可以再次拿到 undefined。组装快照也不带注册时的 `required`，所以不能按名字推定可选。真实提供者回归确认了这个漏修。参考 [DSH 的刷新入口](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/core/agent-loop/src/agent.ts#L448-L456) 和 [对应的刷新逻辑](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/core/system-prompt/src/index.ts#L581-L609)。

## 修复行为

宿主先在真实注册的提供者返回边界校验 `text`，首次组装和请求前刷新都走这条路径。只在当前有效注册明确写了 `required: false`、且值恰好缺失时，用空字符串表示可选信息未提供。不根据上下文名称推断，也不按旧快照推断。未知、未标注、必需上下文，以及对象等非字符串异常值，会以包含上下文名称的错误停止，不输出正文，不向模型发送不完整请求。组装钩子返回结果也经过检查。真实沙箱和审批语义不变。

补丁以 DeepSeek Harness 官方源码标签 `dsh-v0.2.2-rc.5` 为基线，供宿主维护者验证。不要直接改线上安装文件，也不要按此补丁声称覆盖其他版本。

```sh
git apply --check /path/to/dsh-start-pack/patches/dsh-0.2.2-rc.5/prompt-context-boundary.patch
git apply /path/to/dsh-start-pack/patches/dsh-0.2.2-rc.5/prompt-context-boundary.patch
```

## 验证

`git apply --check` 对官方标签中的原文件通过。隔离验证使用 DSH 0.2.2-rc.5 Linux Web 的本地副本，在相同的宿主模块中应用等价改动，未构建或发布官方安装包；PowerPack 不含旧的组装绕法。使用本地合成文件和模拟模型，未访问真实模型或用户会话。

`node test/integration/pp-build-context-boundary.mjs /path/to/patched-dsh-install` 覆盖七个场景：正常读取；显式可选项在组装和刷新均缺失；只在刷新时缺失；同名但必需的提供者在刷新缺失；未标记的第三方项缺失；使用插值的必需权限上下文缺失；可选项返回非字符串。前 3 项继续发送下一步，后 4 项给出具名错误并确保没有下一次模型请求。

PowerPack 常规测试 174 项通过；本提交不随插件安装修改宿主文件。

若失败发生在工具返回后，核对外层 `tool/result`、第二个 `step/start` 和错误堆栈。若首轮在 `step/start` 前失败，应分别定位工具解析、提示组装或 `pre-step` 回调，不假定是同一个根因。排查不需要提交对话正文、被读取文件或令牌。

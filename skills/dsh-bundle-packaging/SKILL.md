---
name: dsh-bundle-packaging
description: "Package a DSH plugin or bundle."
whenToUse: &triggers "打包 DSH、开发插件、检查 Cordis 补丁 / DSH bundle, plugin packaging, cordis.patch.yml"
when_to_use: *triggers
---

# DSH 插件与组合包

先确定真实宿主版本及最低兼容目标。从该版本读取补丁加载、模块导出、插件兼容判定和客户端槽位实现。Windows 桌面与其他宿主的实测分别记录。检查第三方插件是否在当前 profile 中实际有效。

## 四名一致

- `package.json` 的 `name` 与客户端 `window.__ModuleLoader__.load({ id })` 的 `id` 一致。
- 主补丁行的 `id` 与客户端使用的 `NAMESPACE` 一致。
- 将预设补丁列入 `dsh.bundle.patch`，检查每条路径在发布 tarball 中存在，且受支持的子路径从包导出可达。
- 无构建客户端通过加载器提供的 `require` 访问声明注入的依赖。使用 `react/jsx-runtime` 和宿主题样式变量，客户端文件符合宿主所需的脚本语法。

## 装配约束

Cordis 补丁匹配相同 `id` 时会替换整行，覆盖前先读宿主默认项并检查合并后的结果。权限预设保留原生键和默认选择，审批由宿主管理。在预设中继续使用宿主文件系统与原生观察门禁。

检查可选插件的服务就绪方式、缺席路径和重载清理。通过宿主试验服务依赖注册顺序。打包技能时使用原生 filesystem provider 的 `bundledSkillDir`，并用真实发现路径检查候选和用户同名覆盖。

核对目标宿主的 semver 兼容算法。声明可确认的宿主 peer 区间，对预发行边界做接受和拒绝测试。运行时需要宿主提供的依赖与开发时工具各自声明。发布包中检查许可证、文档、补丁、导出和必要资产。

## 验收顺序

先运行静态、单元和最小装配测试，再执行 `npm pack --dry-run` 检查文件和体积。按照用户已批准的方式在支持的宿主挂载本地包，验证预设切换、插件页、原生权限和实际外部协作插件。记录宿主版本、命令、通过项和待验证项。只有明确授权后执行 npm 或市场发布。

## 用源码确认兼容边界

从最低支持版的真实发布包读取 `package.json`、补丁加载函数和客户端 loader。版本号相同的桌面与 CLI 可能装配不同能力，记录当前测试入口、实际装入的包和启动目录。确认 `peerDependencies` 使用宿主兼容算法能消费的键。例如宿主可能只检查特定 scope 的核心包，并把多个键与同一个 runtime version 比较。此时核对边界是否包含所需预发行版本，避免把内部子包版本误当独立匹配值。测试最低版和当前可得版，注明未实测的中间版和宿主平台。

对 package exports 的检查要从消费视角进行。确认安装后的 `name` 可解析主插件，所用子路径有明确导出，补丁路径存在，以及桌面插件注册使用的入口无需现场构建。无构建前端如果使用 React JSX 运行时，应使用该宿主加载器能解析的方式。宿主 inject 列出的模块用来保证加载顺序，客户端在回调里通过合约提供的接口访问模块。

## 补丁装配核对

| 检查点 | 要观察什么 |
|---|---|
| 一条顶层行被覆盖 | 生效行保留必需的原生键、默认值和依赖 |
| 五个预设补丁挂载 | loader 支持数组顺序且每份配置只注册一次 |
| 可选外部插件启用 | 依据生效配置确认等待条件，避免把安装视为活跃 |
| 可选外部插件缺席 | 原生功能保留、消费者完成加载 |
| 预设继承工具与文件系统 | 工具表按要求收敛，实际宿主级权限继续生效 |
| 重载 | 停止并释放服务、监听器和旧闭包，后继实例可用 |

遇到注入等待问题，记录生效行何时匹配、依赖服务何时注册和消费者实际启动的时间。可选能力应通过官方作用域和活跃配置判断，避免单看磁盘路径。一个实例停止后再启动时检查默认值和依赖事件是否重建，并查热重载中短暂状态下不会发生并行冲突。涉及外部包时在两个隔离 profile 各做一次正式启动和最低功能操作。

## 检查 tarball 的消费者视角

```sh
npm run build
npm test
npm pack --dry-run --json
npm pack --pack-destination /path/to/approved-temp-dir
tar -tf /path/to/approved-temp-dir/package-name-version.tgz
```

在允许的隔离目录安装本次 tarball，使用专门 profile 或 CI 运行实际 loader。发布前核对版本、许可证和补丁及技能文件。检查文件清单排除本地 profile、工作树临时配置、密钥和测试产物。确认 README 的命令对安装后环境也成立。若文件由路径别名引用，确保从 tarball 能定位同名文件。输出体积用于核对硬约束与零构建要求，另记测试依赖体积和所需运行时工具。

## 实机验证记录

```text
host: 0.2.x, platform and profile
artifact: commit/hash and tarball name
mount: scratch profile, local link or test tarball
loader: package exports and explicit dependency readiness
presets: select each through the host's normal path
permissions: defaults remain usable, native decisions observed
client: summary, page, form update, RPC disconnect
skills: catalog, body read, same-name user override
optional integrations: installed and absent scenarios
limits: desktop/model/account checks still pending
```

将桌面插件侧和服务端的证据配对。前端槽位出现说明注册成功，表单读回和 RPC 调用说明页面真正可用。宿主原生权限切换和外部协作插件权责在其正式场景验证。真实模型缓存检查不能由 CLI 启动成功代表，保留实际缓存数据。未获批准的挂载和发布留出可复现步骤，避免把构建结果写成已发布状态。

## 从异常表现定位层级

| 观察 | 优先检查 |
|---|---|
| 包能安装，宿主找不到插件 | 发布包文件、入口导出、装载声明及 profile 作用域 |
| CLI 正常，桌面没有设置页 | 客户端加载平台、模块 ID、槽位注册和注入顺序 |
| 设置页显示，实时数据不可用 | RPC namespace、回调参数、连接状态和 host 插件启用 |
| 预设存在，创建会话时缺少工具 | 预设内注册顺序、实际继承目录及版本条件 |
| 技能出现在列表，但正文打不开 | tarball 内技能路径、元数据和原生文件系统来源 |
| 已写新配置，重新载入仍走旧值 | 整行覆盖、同名补丁顺序、热重载和缓存来源 |

在隔离 profile 中只启用最小所需能力，观察插件启动顺序。逐个恢复主 profile 的外部集成，确认哪一步带来配置或服务差异。对于仅在某一版失败的场景，复用同一 tarball 及等价输入比较最低支持版与现役版。差异能够定位时，在测试中保留复验，记录已测版本而不把版本区间都当作实测。

如果升级改变了客户端槽位或 RPC 合约，检查该变化是否能通过宿主既有兼容层处理。需要新支线时让旧版入口和外部保存数据仍有明确定义。发布前在发布物里核对客户端文件与宿主文件版本一致。

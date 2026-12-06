# Forma CLI：独立安装与导出

Pack 仅提供这份工作流程；上游程序由用户另行安装。固定版本为
[`forma-3d@0.4.5`](https://registry.npmjs.org/forma-3d/0.4.5)，上游项目是
[wrong-nebula/forma](https://github.com/wrong-nebula/forma)。不使用 Pack 或 DSH 的
`node_modules`，不全局安装，不自动下载升级。安装需要联网和用户授权；
已安装后的示例不用联网。上游代码未复制进 Pack。

在当前项目目录运行。若已存在 `.powerpack-tools/forma`，先确认归属，不要直接覆盖。
不要提交工具目录到版本库。

```sh
npm install --prefix .powerpack-tools/forma --no-save --package-lock=false --ignore-scripts --no-audit --no-fund forma-3d@0.4.5
```

Windows PowerShell 把上面的 `npm` 换成 `npm.cmd`。以下命令把路径作为参数传给 Node，
不需要管道、重定向或更改 PowerShell 的脚本策略。假设你已创建 `models` 目录并写好
`models/mounting-plate.forma`，且下面的输出文件名未被占用。

```sh
node .powerpack-tools/forma/node_modules/forma-3d/bin/forma.mjs --version
node .powerpack-tools/forma/node_modules/forma-3d/bin/forma.mjs eval --strict --out models/mounting-plate.glb --render models/mounting-plate.png models/mounting-plate.forma
node .powerpack-tools/forma/node_modules/forma-3d/bin/forma.mjs eval --strict --out models/mounting-plate.stl models/mounting-plate.forma
```

版本检查应显示 `forma 0.4.5`。例子中 `box` 是 60 × 30 × 6 mm 的板，
两个直径 5 mm 的通孔沿 X 轴位于 −18、+18 mm（中心距 36 mm）。改为 −22、+22 mm
就是 44 mm。导出一个零件时默认输出最后修改的零件；如用户明确要导出多零件装配，
使用 `eval --scene` 并检查装配整体。CLI 失败或工具被限制时，保留源码并说明阻断原因。

# Plannotator · OMP 中文版

给 Oh My Pi（OMP）用的中文维护版。基于 [Plannotator v0.29.63](https://github.com/backnotprop/plannotator/tree/v0.29.63)，支持用 OMP 的模型审阅代码，另有中文界面、SVG 预览、可折叠清单和旧版 GitLab 兼容。

[安装与更新](#安装与更新) · [迁移与回滚](README.zh-CN.md) · [构建记录](https://github.com/li-keli/plannotator/actions/workflows/omp-release.yml) · [上游文档](https://github.com/backnotprop/plannotator#readme)

## 这个版本改了什么

### 代码对比新增历史标注

想知道这几行代码上次是谁改的？在顶部工具栏或导读每个文件的摘要旁打开「历史标注」，也可以右键行号开启，再在原位置右键关闭。作者、日期和历史栏的空白处都能右键关闭。默认关闭，开启后先标出本次修改、删除的旧行，也可以选「全部历史行」。新增文件没有旧版本，不显示标注，但仍可切换其他文件的显示模式。

精简模式只显示作者（72 px），标准模式显示日期和作者（136 px）。窄窗口自动精简，长名字截断。连续同一次提交只显示一次，自己的提交会高亮。悬停可看完整作者、时间和提交摘要，复制 SHA，或直接打开历史文件的对应行。本地 Git 使用归属提交里的路径和行号；仅有 GitLab 远程历史时，打开 MR 修改前的对应行。

标注来自**修改前**的版本，表示最后一次修改该行的人，不一定是最初作者。支持本地 Git 和 GitLab MR；历史不可用时仍可正常审阅。显示模式和标注范围会在本机记住。

### 用 OMP 的模型审阅代码

在「智能体」中展开「引导式审阅」或「审阅智能体」，选择 **OMP**。本机需要能运行 `omp`，并已在 OMP 中配置模型。模型列表来自 OMP，不受 Codex CLI 列表限制。同名模型按提供方区分，推理档位随模型变化。

从 OMP 打开时，首次默认使用当前会话模型。两个入口分别记住选择。每次审阅都会启动独立的 OMP 进程，复用本机授权，不会把审阅消息发进当前对话，也不会切换当前对话的模型。

### 简体中文界面

方案批注、代码评审、设置面板和插件提示直接显示中文，无需另外安装语言包。译文写入源码，[中文词典](locales/zh-CN.json) 用于维护时对照。

### 方案里的 SVG 可以直接预览

在 Markdown 方案里用 `svg` 标记代码块，就能看到图形。预览适配当前主题，不需要开启 HTML 嵌入，也不会执行 SVG 脚本。无法显示时可以查看源码。

````markdown
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48">
  <rect x="1" y="1" width="238" height="46" rx="8" fill="none" stroke="currentColor"/>
  <text x="120" y="30" text-anchor="middle" fill="currentColor">方案已通过</text>
</svg>
```
````

### 执行清单不再常驻占屏

方案通过后，输入 `/plannotator-progress` 循环切换显示方式。插件会记住上次的选择。

| 模式 | 终端显示 |
| --- | --- |
| 精简（默认） | 两行摘要 |
| 展开 | 最多展示十项任务 |
| 隐藏 | 只留状态栏，待办和进度继续同步 |

### 旧版自托管 GitLab 也能打开 MR

照常使用 `/plannotator-review <MR 地址>`。当 `raw_diffs` 和 `diffs` 都返回 404 时，插件改用旧版 `changes` 接口读取差异。权限错误不会触发降级，GitLab.com 不受影响。

## 安装与更新

首次安装时选择 **`omp-release`**，不是源码分支。已有 npm 版或手动改过插件的用户，请先看[迁移与回滚](README.zh-CN.md)。

```sh
omp plugin install github:li-keli/plannotator#omp-release
```

以后按需更新，完成后重启 OMP：

```sh
omp plugin upgrade @plannotator/pi-extension
```

推送到 `omp-zh` 后，GitHub Actions 构建插件并把产物发布到 `omp-release`。**发布不会自动更新你的电脑。** 包名沿用 `@plannotator/pi-extension`，上游版本号不变时也能通过 Git 提交更新。

## 维护

`main` 保留上游代码，`omp-zh` 用于开发。请勿直接修改 `omp-release`，它由[发布流程](.github/workflows/omp-release.yml)生成。插件 `package.json` 中的 `ompSourceCommit` 指向对应源码提交。

许可证：[MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE)。

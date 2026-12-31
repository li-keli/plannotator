# Plannotator · OMP 中文版

在 [Oh My Pi（OMP）](https://omp.sh) 里和 AI 一起改代码时，直接对着终端里的几百行方案或代码差异逐条核对并不方便。Plannotator 作为 OMP 插件，会在本地浏览器打开可视化审阅页面：动手改代码前可以先审阅和批注实现方案，改完代码后可以像看 PR 一样逐行批注，把修改意见直接送回当前 OMP 会话。

本仓库是基于上游 [Plannotator v0.29.63](https://github.com/backnotprop/plannotator/tree/v0.29.63) 的 OMP 简体中文维护版，提供中文界面、方案 SVG 预览、可折叠执行清单、代码历史标注、OMP 模型独立审阅和旧版自托管 GitLab 兼容。

[安装与更新](#安装与更新) · [首次使用](#首次使用) · [中文维护版特色](#中文维护版特色) · [迁移与回滚](README.zh-CN.md) · [构建记录](https://github.com/li-keli/plannotator/actions/workflows/omp-release.yml) · [上游文档](https://github.com/backnotprop/plannotator#readme)

## 安装与更新

首次安装请使用发布分支 **`omp-release`**，不要直接安装源码分支 `omp-zh`：

```sh
omp plugin install github:li-keli/plannotator#omp-release
```

安装完成后，在已打开的 OMP 会话中执行 `/restart`（或重新启动 OMP）加载插件。

> **从 npm 版或本地修改迁移**：如果本机已经安装过 npm 版 `@plannotator/pi-extension`，或手动改过插件目录，请先查看 [迁移与回滚](README.zh-CN.md) 完成备份，再直接安装覆盖。不要先卸载，以免清空已有插件设置。

后续按需执行以下命令更新，更新后同样需要 `/restart` 或重启 OMP：

```sh
omp plugin upgrade @plannotator/pi-extension
```

推送到 `omp-zh` 后，GitHub Actions 会自动构建插件并发布到 `omp-release`。**远端发布不会自动更新你的本机环境，OMP 也不会自动重启。** 插件包名沿用 `@plannotator/pi-extension`，即使上游版本号未变，也可以通过 Git 提交拉取更新。

## 首次使用

如果你是第一次在 OMP 中使用 Plannotator，可以按下面两种常见流程上手：

1. **先审阅方案再动手写代码**
   用 `omp --plan` 启动，或在对话中输入 `/plannotator-plan-mode`（快捷键 `Ctrl+Alt+P`）开启计划模式。计划模式下 AI 只能读取代码和编辑计划文件，不会修改业务代码。方案写完后会在浏览器自动打开审阅页：你可以直接批准、附带说明批准，或划词批注后打回修改；修改重提时会高亮前后差异。页面打开期间，你仍可在 OMP 中继续对话，或在审阅页通过「询问当前会话」追问细节。批准后，OMP 自动进入执行阶段并同步任务清单进度。

2. **审阅代码变动、PR/MR 或文档**
   改动完成后，输入 `/plannotator-review` 在浏览器中查看差异并逐行批注；需要批注 Markdown 文档、本地页面或上一条回复时，运行 `/plannotator-annotate` 或 `/plannotator-last`。提交的批注会作为新消息回到当前 OMP 会话。

### 常用命令

| 命令 / 入口 | 用途 |
| --- | --- |
| `/plannotator-plan-mode`（或 `Ctrl+Alt+P`、`omp --plan`） | 开关计划模式，先审阅方案再执行 |
| `/plannotator-review [目录 \| PR/MR 地址]` | 审阅当前变更、指定仓库目录或 PR/MR（支持 `--base <ref>`、`--git`、`--gitbutler`、`--patch-file <文件>`） |
| `/plannotator-annotate <文件 \| 目录 \| URL>` | 批注单个或多个文件、目录或网页；本地 `http://localhost:...` 页面默认进入实时批注，加 `--static` 转为静态文本 |
| `/plannotator-last` | 批注助手的上一条回复 |
| `/plannotator-progress` | 方案执行期间，循环切换终端清单的显示方式 |
| `/plannotator-inbox` | 打开 Plannotator 收件箱（需已安装 `plannotator` CLI） |

### 在 OMP 中需要注意的行为

- **内置扩展工具默认开启**：OMP 默认启用 `plannotator` 工具（`xd://plannotator`），你可以直接在对话里让 AI 打开某个文件或变更进行审阅。如需关闭，可设置环境变量 `PLANNOTATOR_AGENT_TOOL=0`，或在 `~/.plannotator/config.json` 中写入 `{ "agentTool": false }` 后重启 OMP。
- **「询问当前会话」仅对插件入口生效**：通过上述斜杠命令或扩展工具打开的审阅页，可以在页面里直接向当前 OMP 会话提问；若从终端手动运行独立的 `plannotator` CLI，页面不会连回当前会话。
- 更多阶段配置（如分阶段模型、工具列表和无浏览器时的行为）见 [Pi / OMP 扩展文档](apps/pi-extension/README.md)。

## 中文维护版特色

### 日常使用：简体中文界面

方案批注、代码评审、设置面板和插件提示默认显示简体中文，无需额外安装语言包。译文直接写入源码，[中文词典](locales/zh-CN.json) 用于维护时对照。

### 审阅与执行方案

#### 方案里的 SVG 代码块直接预览

在 Markdown 方案中用 `svg` 标记代码块即可直接渲染图示，自动适配当前明暗模式与主题配色，无需开启 HTML 嵌入。

````markdown
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48">
  <rect x="1" y="1" width="238" height="46" rx="8" fill="none" stroke="currentColor"/>
  <text x="120" y="30" text-anchor="middle" fill="currentColor">方案已通过</text>
</svg>
```
````

图形以独立图片方式显示，不向页面插入原始 DOM，也不会执行 SVG 脚本。预览图支持随时点击「源码 / 预览」切换；内容超过 512 KB、缺少 `<svg>` 根节点或解码失败时自动回退显示源码。

#### 执行清单支持精简、展开与隐藏

方案批准进入执行阶段后，使用 `/plannotator-progress` 循环切换终端清单显示模式，避免长清单持续占屏。插件会在本机配置中记住上次选择：

| 模式 | 终端显示 |
| --- | --- |
| 精简（默认） | 两行摘要（进度条与当前待办项） |
| 展开 | 最多展示 10 项任务，窗口随当前未完成项移动 |
| 隐藏 | 移除终端清单组件，仅保留状态栏进度，待办与进度继续同步 |

### 审阅代码与 GitLab MR

#### 代码对比查看历史标注

看旧代码改动时，如果想确认某几行上次是谁在什么时候修改的，可以在顶部工具栏或导读每个文件的摘要旁打开「历史标注」，也可以直接右键行号开启；在行号、作者、日期或历史栏空白处再次右键即可关闭。

- **显示模式与范围**：默认关闭。精简模式只显示作者（72 px），标准模式显示日期和作者（136 px）；窗口较窄时自动精简，长名字截断。默认仅标注本次修改或删除的旧行，也可以切换到「全部历史行」。连续同一次提交只显示一次，自己的提交会高亮。
- **悬停与跳转**：悬停可查看完整作者、提交时间和提交摘要，支持复制 SHA，或直接打开历史文件的对应行。本地 Git 会定位到归属提交中的路径和行号；仅有 GitLab 远程历史时，打开 MR 修改前的对应行。
- **限制与说明**：标注来自**修改前**的版本，表示最后一次修改该行的人，不一定是最初作者。新增文件没有旧版本，不显示标注（但仍可通过其入口切换其他文件的显示模式）。支持本地 Git 和 GitLab MR；静态补丁或历史不可用时不影响正常审阅。显示模式和标注范围会保存在本机。

#### 用 OMP 已配置的模型执行 AI 审阅

在代码审阅页的「智能体」面板中展开「引导式审阅」或「审阅智能体」，选择 **OMP** 即可调用本机 OMP 已配置的模型生成代码导读或自动评审意见。

- **前提**：本机可执行 `omp`，并已在 OMP 中配置好模型。
- **模型选择**：模型列表直接来自 OMP，不受 Codex CLI 列表限制；同名模型按提供方区分，推理档位随模型能力变化。
- **会话隔离**：从 OMP 打开审阅页时，首次默认使用当前会话模型，两个入口各自记住上次选择。每次审阅都会启动独立的临时 OMP 进程，复用本机授权且仅启用代码排查所需的内置工具，不会往当前对话发送审阅消息，也不会切换当前对话的模型。

#### 兼容旧版自托管 GitLab MR

照常使用 `/plannotator-review <MR 地址>`。对于自托管 GitLab，当同一 MR 的 `raw_diffs` 和 `diffs` 接口均返回 404 时，插件会自动改用旧版 `changes` 接口读取差异并提交评审。

- 权限错误等非 404 错误不会触发降级。
- 旧版 `changes` 接口不支持分页，若服务端返回差异截断（`overflow`），插件会中止读取并提示前往 GitLab 网页查看完整变更。
- `gitlab.com` 不受此逻辑影响。

## 维护与许可

- **上游版本**：基于 [Plannotator v0.29.63](https://github.com/backnotprop/plannotator/tree/v0.29.63)，完整能力与通用配置说明见 [上游文档](https://github.com/backnotprop/plannotator#readme)。
- **分支说明**：`main` 保留上游代码，`omp-zh` 用于本版开发。请勿直接修改 `omp-release`，该分支由 [发布流程](.github/workflows/omp-release.yml)自动生成；发布产物 `package.json` 中的 `ompSourceCommit` 字段指向对应的源码提交。
- **中文维护版新增代码**：`li-keli` 在本分支中拥有版权的原创代码及修改部分采用 [MITNC-1.1（MIT + No Capture）](LICENSE.MITNC-1.1)。这是源码可用许可，不是标准 MIT 许可。在同时包含上游代码和本版改动的文件中，它只适用于上述增量。
- **上游和第三方代码**：Plannotator 上游代码保留 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE) 授权，另有声明的组件按各自许可执行。此前已授予的权利不受影响。

<p align="center">
  <img src="assets/brand/aghanim/animated/aghanim-v3-intro.svg" width="180" height="180" alt="A 杖动态标志" />
</p>

<h1 align="center">A 杖 · Aghanim</h1>

<p align="center">
  <strong>把多件智能体工具叠成一根「A 杖」的中文 AI 桌面工作台</strong><br />
  <a href="https://github.com/javaecrainbow/Aghanim/releases/latest"><strong>下载最新版</strong></a> ·
  <a href="#features">功能亮点</a> ·
  <a href="#install">安装</a> ·
  <a href="README.en.md">English</a>
</p>

---

A 杖（Aghanim）基于开源项目 [T3 Code](https://github.com/pingdotgg/t3code) 定制，当前同步到官方 **v0.1.14**，并合入了社区版 stardust-legacy 的功能。它在一个界面里驱动你本机已登录的 Claude Code、Codex、Cursor、OpenCode 等智能体，用的是你自己的订阅；在此之上加了中文界面、额度与用量洞察、任务步骤卡、产物墙等一整套工作台能力。

<a id="features"></a>

## 功能亮点

### 本分支的三项增强

#### 1. 终端之间用快捷键切换输入光标

开了多个终端时，不用伸手拿鼠标：光标在终端里，按 <kbd>⌥</kbd><kbd>⌘</kbd>+方向键就跳到相邻的终端，键位沿用 Ghostty 的习惯。

- <kbd>←</kbd> / <kbd>↑</kbd> 跳到上一个终端，<kbd>→</kbd> / <kbd>↓</kbd> 跳到下一个，到头后回到另一端。
- 顺序就是终端列表的顺序：同一标签里的分屏按排列先后（左右分屏从左到右，上下分屏从上到下），走完接着进下一个标签。
- 在终端里打字时也能用，这组按键不会漏给 shell。
- Windows 和 Linux 上是 <kbd>Ctrl</kbd><kbd>Alt</kbd>+方向键。
- 想换键位：设置 → 快捷键 →「终端：聚焦上一个」/「终端：聚焦下一个」。

<p align="center">
  <img src="assets/terminal-focus-dark.png" alt="两个并排的终端，用 Option+Command+方向键在它们之间切换输入光标" width="92%" />
</p>

#### 2. 会话先由 AI 给分类建议，再由你手动定

「待归类」里的会话可以交给模型先分一遍，但每一条放到哪里由你决定。

- 入口：侧边栏按分类分组时，把鼠标移到「待归类」分组标题上，点右侧的整理图标（提示文字是「用 AI 整理未分类线程」）。待归类第一次满 5 条时，侧边栏还会提示一次「帮我分类」。
- 模型只收到会话标题和现有分类的名字，不读对话内容。
- 弹出的「分类建议」里，每条会话带一句理由和一个分类下拉框：不认同就当场改到别的分类，不想动的取消勾选。
- 点「移动 N 个会话」后才生效，只移动勾选的那些。现有分类都放不进时，模型会提议新分类和关键词，你留用才会创建。
- 手动定过的会话不会再被自动归类挪走。之后想改：右键会话 →「调整分类…」，也可以在里面「恢复自动归类」。
- 用哪个模型：设置 → 会话 → 侧边栏分类 →「让模型建议分类」一行右侧的下拉框，默认是「费用最低的就绪模型」；弹窗左下角会显示这次实际用的模型。

<p align="center">
  <img src="assets/categorize-suggest-zh-dark.png" alt="分类建议弹窗：每条会话有勾选框、理由和分类下拉框，底部是「移动 12 个会话」" width="60%" />
</p>

#### 3. 侧边栏一键打开 Magpie 资源库

[Magpie](https://github.com/yetone/magpie) 自带一个资源库，集中管理和检索 Skill、MCP 服务和插件。侧边栏底部设置图标旁边多了一个喜鹊图标，点一下就打开 Magpie 的窗口，找 Skill、查 MCP、翻插件不用离开工作台再去找应用。

- 需要本机已安装 Magpie；没装时会提示先安装。
- 仅 macOS 桌面版有这个入口，Windows 版、网页版和手机端不显示。

<p align="center">
  <img src="assets/magpie-entry-dark.png" alt="侧边栏底部的 Magpie 喜鹊图标入口" width="50%" />
</p>

### 待我处理收件箱与 AI 分类侧边栏

- 侧边栏顶部集中显示「正在进行」和「待我处理」：待授权、待回答、运行失败、有新结果，每条都能直接处理，或设「稍后提醒」（1 小时后、今晚、明天）。
- 线程默认按主题分类分组，有通用、开发者、创作者三套预设，也能切回按项目分组。
- 「待归类」分组上可以用 AI 整理：模型只读会话标题，逐条给出归类建议和理由，你可以逐条改分类后再确认，详见上面的第 2 项。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/inbox-zh-dark.webp" />
    <img src="assets/inbox-zh-light.webp" alt="线程状态菜单：进行中、待我处理、已完成" width="60%" />
  </picture>
</p>

### 额度与用量，一眼看清

- **顶栏额度胶囊**：会话页顶栏常驻 Claude、Codex 等各账号的剩余额度，展开看重置时间、手动刷新。
- **额度卡片与本周重置时间轴**：每个账号的剩余额度、与时间进度的对比和重置时间；时间轴标出预计用完后等待重置的空档。
- **额度健康总览**（苹果主题）：一句话结论、每个账号的额度圆环和燃尽预测，即下图。
- **费用与令牌看板**：和上一时段对比，按模型、按项目拆分。
- 入口：侧边栏底部「用量」，或按 <kbd>⌘</kbd><kbd>U</kbd>。

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/quota-zh-dark.gif" />
    <img src="assets/quota-zh-light.gif" alt="额度健康看板与本周重置时间轴" width="92%" />
  </picture>
  <br /><sub>苹果主题下的额度健康看板（设置 → 外观 → 主题 → 苹果）</sub>
</p>

### 输入台：模型胶囊、推理强度、会话统计

- **一体化模型胶囊**：搜索模型、按提供方切换，每个模型旁标着剩余额度；在搜索框里按 <kbd>Enter</kbd> 选中模型并直接关闭弹窗；底部切换访问权限（完全访问 / 自动 / 需审批）。
- **推理强度**：弹窗里一排档位直接点选，也可用方向键切换。
- **会话统计条**：输入框下方显示轮次、步数、实时 tok/s、令牌和缓存命中率；点开看模型思考与工具执行的时间占比。
- **长对话交接**：显示上下文用量，快满时提醒，一键生成交接草稿、开新会话接着做。

<p align="center">
  <img src="assets/community/v1.2.0/demo-composer-stats.gif" alt="模型胶囊与会话统计浮层" width="92%" />
</p>

### 任务步骤卡

智能体跑多步任务时，输入框上方浮着一张进度卡（如「2/6 · 运行组件测试」），结束显示总耗时。点开看每个阶段读了、改了哪些文件；终端命令翻译成「读取、搜索、运行测试、构建」等说法，原始命令可展开。审批和决策直接在卡里完成。

### 产物墙与预览批注

- **产物墙**：会话详情面板的「产物」页集中展示本会话或本项目产出的图片、视频、网页和文档，图片可放大或滑动对比，一键附加到输入框继续改。
- **预览图钉批注**（桌面版）：在内置浏览器预览里点页面元素钉编号批注，「发给助手」把全部批注连同局部截图一次交给智能体。
- **详情面板**：还有接续历史（同一件事前后接续的会话串在一起）和运行检查器。

### 存储与清理（先预览再执行）

扫描磁盘画出空间地图，可清理项分三档：「放心清」（可重建的缓存）、「看一眼」（移到废纸篓，可撤销）、「只提醒」（不动）。有未提交改动的工作树会先抢救再清理。规则固定、不靠 AI 判断，执行前先给你预览。入口：设置 → 存储与清理。

### 更顺手的细节

- 中文界面默认跟随系统语言，本分支新增的界面和桌面菜单都有中文。
- 新对话时，如果以前做过类似的事，会提示并可直接回到那个会话。
- 不发送任何产品使用统计：上游的匿名统计和社区版的日活统计都已移除。
- macOS 上开了 Clash 等系统代理时，桌面版后台自动走系统代理。

### 可选功能（默认关闭，在设置里打开）

- 额度用完自动切换到备用提供方（设置 → 提供方）。
- Claude 订阅额度自动保护：额度到 80% 提醒保存进度，到 90% 请智能体收尾（设置 → 提供方 → Claude）。
- 苹果风格主题：SF / 苹方字体、更大圆角和毛玻璃（设置 → 外观）。
- 交互式 Claude Code（TUI）模式，实验性（设置 → 提供方 → Claude）。

### 来自 T3 Code 的基础能力

- 一个界面驱动 Claude Code、Codex、Cursor、OpenCode、Grok、Kiro、Pi 等本机已登录的智能体，每个会话可单独切换模型。
- 桌面、浏览器、iOS / Android 多端连接，支持局域网、Tailscale 和隧道远程操控。
- 每个任务可在独立 Git 工作树中运行，内置 diff、提交、拉取请求和 Issue 关联。
- 可分屏终端、内置浏览器预览、文件与 diff 面板、语音输入、定时任务和子智能体。

<a id="install"></a>

## 安装

### macOS（Apple Silicon）

1. 到 [Releases](https://github.com/javaecrainbow/Aghanim/releases/latest) 下载 `Aghanim-<版本>-arm64.dmg`，把 `Aghanim.app` 拖进「应用程序」。
2. 这是未签名的构建，首次打开会被系统拦截：到 **系统设置 → 隐私与安全性** 点「仍要打开」，或运行：
   ```bash
   xattr -dr com.apple.quarantine /Applications/Aghanim.app
   ```
3. 使用你本机已登录的智能体 CLI（Claude Code、Codex、Cursor、OpenCode 等）。

### Windows（x64）

1. 到 [Releases](https://github.com/javaecrainbow/Aghanim/releases/latest) 下载 `Aghanim-<版本>-x64.exe`，双击安装。
2. 安装包没有代码签名，Windows SmartScreen 会拦一下：点「更多信息」→「仍要运行」。
3. 使用你本机已登录的智能体 CLI（Claude Code、Codex、Cursor、OpenCode 等）。

Windows 版目前不含 WSL 后端和 Magpie 入口；终端切换快捷键是 <kbd>Ctrl</kbd><kbd>Alt</kbd>+方向键。

> **注意**：A 杖与官方 T3 Code 共用同一份本机数据（对话、设置、钥匙串），从 T3 Code 切换过来历史不会丢；但两者**不能同时运行**，打开其中一个前请先完全退出另一个。Windows 上两者用的是同一个应用标识，建议只装其中一个。目前没有应用内自动更新，新版本请到 Releases 下载。

## 标志

三条色条叠成字母 A：紫、蓝两条腿和一条青色横条，顶端嵌一颗白色四角星，代表多件工具合成一个整体。完整设计稿（SVG、PNG、动效、favicon 与生成脚本）在 [`assets/brand/aghanim/`](assets/brand/aghanim/README.md)。

## 开发

需要 Node `26.13.1`（见 `package.json` 的 `engines`）。

```bash
vp i                      # 安装依赖
vp run dev                # 服务端 + 网页
vp run dev:desktop        # Electron 桌面端
vp run dist:desktop:dmg   # 打 macOS 安装包
vp run dist:desktop:win:x64  # 打 Windows 安装包
```

更多说明见 [docs/operations/00_development.md](docs/operations/00_development.md)。

## 开源协议与致谢

本项目基于 [pingdotgg/t3code](https://github.com/pingdotgg/t3code) 开发，保留上游 [MIT 许可证](LICENSE)，与上游官方无隶属关系；T3 Code 的商标与品牌不在 MIT 授权范围内，见 [TRADEMARK.md](TRADEMARK.md)。上游原始说明见 [README.upstream.md](README.upstream.md)。

「Aghanim」与「A 杖」出自 Dota 的物品名，标志造型为原创。对外发布前建议先确认商标风险。

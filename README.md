<p align="center">
  <img src="assets/brand/aghanim/logo/png/aghanim-v3-icon-1024.png" width="96" height="96" alt="A 杖图标" />
</p>

<h1 align="center">A 杖 · Aghanim</h1>

<p align="center">
  <strong>把多件智能体工具叠成一根「A 杖」的中文 AI 桌面工作台</strong><br />
  <a href="README.en.md">English</a>
</p>

---

A 杖（Aghanim）基于开源项目 [T3 Code](https://github.com/pingdotgg/t3code) 定制，当前同步到官方 **v0.1.13**（`bc0f04da94`），并合入了社区版 stardust-legacy 的功能。它在一个界面里驱动你本机已登录的 Claude Code、Codex、Cursor、OpenCode 等智能体，支持桌面、网页和远程连接。

## 标志

<p align="center">
  <img src="assets/brand/aghanim/preview/aghanim-v3-preview.png" alt="A 杖标志：深色底、白底与应用图标" width="88%" />
</p>

三条色条叠成字母 A：紫、蓝两条腿和一条青色横条，顶端嵌一颗白色四角星，代表多件工具合成一个整体。完整设计稿（SVG、PNG、动效、favicon 与生成脚本）在 [`assets/brand/aghanim/`](assets/brand/aghanim/README.md)。

## 开发

需要 Node `26.13.1`（见 `package.json` 的 `engines`）。

```bash
vp i                 # 安装依赖
vp run dev           # 服务端 + 网页
vp run dev:desktop   # Electron 桌面端
vp run dist:desktop:dmg   # 打 macOS 安装包
```

更多说明见 [docs/operations/00_development.md](docs/operations/00_development.md)。

## 开源协议与致谢

本项目基于 [pingdotgg/t3code](https://github.com/pingdotgg/t3code) 开发，保留上游 [MIT 许可证](LICENSE)，与上游官方无隶属关系；T3 Code 的商标与品牌不在 MIT 授权范围内，见 [TRADEMARK.md](TRADEMARK.md)。上游原始说明见 [README.upstream.md](README.upstream.md)。

「Aghanim」与「A 杖」出自 Dota 的物品名，标志造型为原创。对外发布前建议先确认商标风险。

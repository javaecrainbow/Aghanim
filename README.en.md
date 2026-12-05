<p align="center">
  <img src="assets/brand/aghanim/logo/png/aghanim-v3-icon-1024.png" width="96" height="96" alt="Aghanim icon" />
</p>

<h1 align="center">Aghanim · A 杖</h1>

<p align="center">
  <strong>A desktop AI workbench that stacks your coding agents into one staff</strong><br />
  <a href="README.md">中文</a>
</p>

---

Aghanim (Chinese name: A 杖) is a customized build of the open-source [T3 Code](https://github.com/pingdotgg/t3code), currently synced to upstream **v0.1.13** (`bc0f04da94`) with the community stardust-legacy features merged in. It drives the agents already signed in on your machine (Claude Code, Codex, Cursor, OpenCode and more) from one interface, on desktop, web and remote connections.

## Logo

<p align="center">
  <img src="assets/brand/aghanim/preview/aghanim-v3-preview.png" alt="Aghanim logo on dark, light and app-icon backgrounds" width="88%" />
</p>

Three overlapping bars form the letter A: purple and blue legs with a cyan crossbar, and a white four-point star at the apex — several tools stacked into one. The full design kit (SVG, PNG, animations, favicons and generator scripts) lives in [`assets/brand/aghanim/`](assets/brand/aghanim/README.md).

## Development

Requires Node `26.13.1` (see `engines` in `package.json`).

```bash
vp i                      # install dependencies
vp run dev                # server + web
vp run dev:desktop        # Electron desktop app
vp run dist:desktop:dmg   # build the macOS installer
```

See [docs/operations/00_development.md](docs/operations/00_development.md) for more.

## License and credits

Built on [pingdotgg/t3code](https://github.com/pingdotgg/t3code) under the upstream [MIT license](LICENSE); not affiliated with the upstream project. T3 Code's trademarks and branding are not covered by the MIT license — see [TRADEMARK.md](TRADEMARK.md). The original upstream README is in [README.upstream.md](README.upstream.md).

"Aghanim" and "A 杖" come from a Dota item name; the logo artwork is original. Check trademark risk before any public release.

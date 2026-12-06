<p align="center">
  <img src="assets/brand/aghanim/animated/aghanim-v3-intro.svg" width="180" height="180" alt="Aghanim animated logo" />
</p>

<h1 align="center">Aghanim · A 杖</h1>

<p align="center">
  <strong>A desktop AI workbench that stacks your coding agents into one staff</strong><br />
  <a href="https://github.com/javaecrainbow/Aghanim/releases/latest"><strong>Download latest</strong></a> ·
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="README.md">中文</a>
</p>

---

Aghanim (Chinese name: A 杖) is a customized build of the open-source [T3 Code](https://github.com/pingdotgg/t3code), synced to upstream **v0.1.13** with the community stardust-legacy features merged in. It drives the agents already signed in on your machine — Claude Code, Codex, Cursor, OpenCode and more — on your own subscriptions, and adds a Chinese UI, quota and usage insight, task step cards, an artifact wall and other workbench tools on top.

<a id="features"></a>

## Features

### A "Needs you" inbox and AI-sorted sidebar

- The top of the sidebar gathers **In progress** and **Needs you** items — approvals, questions, failed runs, new results — each with direct actions or a snooze (in an hour, tonight, tomorrow).
- Threads are grouped by topic by default, with General, Developer and Creator presets, or switch back to grouping by project.
- **Sort with AI** on the "Unsorted" group: the model reads only thread titles, proposes a category (or a new one) with a reason for each, and once you confirm, future threads with the same keywords file themselves.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/inbox-en-dark.webp" />
    <img src="assets/inbox-en-light.webp" alt="Thread status menu: In progress, Needs me, Done" width="60%" />
  </picture>
</p>

### Quota and usage at a glance

- **Topbar quota capsule**: remaining quota for each Claude / Codex account stays in the chat header; expand for reset times and a manual refresh.
- **Quota cards and weekly reset timeline**: remaining quota per account, how it compares with elapsed time, and reset times; the timeline marks expected gaps after quota runs out.
- **Quota health overview** (Apple theme): a one-line verdict plus per-account rings and burn-down forecasts, shown below.
- **Cost and token dashboards** compared with the previous period, split by model and by project.
- Open it from **Usage** at the bottom of the sidebar, or press <kbd>⌘</kbd><kbd>U</kbd>.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/quota-en-dark.gif" />
    <img src="assets/quota-en-light.gif" alt="Quota health dashboard and weekly reset timeline" width="92%" />
  </picture>
  <br /><sub>The quota health dashboard in the Apple theme (Settings → Appearance → Theme → Apple)</sub>
</p>

### Composer: model capsule, Starship effort slider, session stats

- **Unified model capsule**: search models, switch providers, see remaining quota next to each model, and pick access mode (full access / auto / supervised) at the bottom.
- **Starship effort slider**: the higher the effort, the further the ship flies; it stops repainting after about 2 seconds idle.
- **Session stats bar**: rounds, steps, live tok/s, tokens and cache hit rate under the composer, with a breakdown of thinking vs. tool time.
- **Long-conversation handoff**: shows context usage, warns when it is nearly full, and drafts a handoff into a fresh thread.

<p align="center">
  <img src="assets/community/v1.2.0/demo-starship-slider.gif" alt="Starship reasoning-effort slider" width="92%" />
</p>

### Task step cards

While an agent runs a multi-step task, a progress card floats above the composer ("2/6 · Running component tests") and reports the total time when done. Open it to see which files each stage read or changed; shell commands read as "read, search, run tests, build", with the raw command one click away. Approvals and decisions happen right in the card.

### Artifact wall and preview annotations

- **Artifact wall**: the thread inspector gathers images, videos, pages and documents produced in the thread or project, with zoom, side-by-side compare and one-click attach back to the composer.
- **Preview pin annotations** (desktop): click elements in the built-in browser preview to drop numbered notes, then send them all — with cropped screenshots — to the agent.
- The inspector also shows continuation history and a run inspector.

### Storage cleanup, preview first

Scans your disk into a space map and sorts cleanup items into three tiers: safe to clear (rebuildable caches), review first (moved to Trash, undoable) and reminders only. Worktrees with uncommitted changes are rescued before cleanup. Fixed rules, no AI judgement, and a preview before anything runs. Settings → Storage & cleanup.

### Small things that add up

- Chinese UI follows the system language, including every screen this fork adds and the desktop menus.
- Move between terminal splits with <kbd>⌥</kbd><kbd>⌘</kbd>+arrow keys (rebindable).
- New threads point you to similar earlier work you can jump back into.
- No product analytics: upstream's anonymous telemetry and the community build's daily-active ping are removed.
- On macOS the desktop backend follows your system proxy (e.g. Clash) automatically.

### Optional (off by default, enable in Settings)

- Switch to a fallback provider when quota runs out (Settings → Providers).
- Claude subscription protection: reminders at 80% and wrap-up at 90% of quota (Settings → Providers → Claude).
- Apple theme with SF / PingFang fonts, larger radii and frosted glass (Settings → Appearance).
- Interactive Claude Code (TUI) mode, experimental (Settings → Providers → Claude).

### From T3 Code

- Drive Claude Code, Codex, Cursor, OpenCode, Grok, Kiro, Pi and more from one interface, switching models per thread.
- Connect from desktop, browser, iOS and Android, locally or remotely over Tailscale or a tunnel.
- Run each task in its own Git worktree with built-in diffs, commits, pull requests and issue links.
- Split terminals, built-in browser preview, file and diff panels, voice input, scheduled tasks and subagents.

<a id="install"></a>

## Install (macOS Apple Silicon)

1. Download `Aghanim-<version>-arm64.dmg` from [Releases](https://github.com/javaecrainbow/Aghanim/releases/latest) and drag `Aghanim.app` into Applications.
2. The build is unsigned, so macOS blocks the first launch: open **System Settings → Privacy & Security** and click "Open Anyway", or run:
   ```bash
   xattr -dr com.apple.quarantine /Applications/Aghanim.app
   ```
3. Use the agent CLIs you are already signed in to (Claude Code, Codex, Cursor, OpenCode, …).

> **Note**: Aghanim shares local data (threads, settings, keychain) with the official T3 Code, so your history carries over, but the two **cannot run at the same time** — quit one completely before opening the other. There is no in-app auto-update yet; get new versions from Releases.

## Logo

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

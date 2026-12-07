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

Aghanim (Chinese name: A 杖) is a customized build of the open-source [T3 Code](https://github.com/pingdotgg/t3code), synced to upstream **v0.1.14** with the community stardust-legacy features merged in. It drives the agents already signed in on your machine — Claude Code, Codex, Cursor, OpenCode and more — on your own subscriptions, and adds a Chinese UI, quota and usage insight, task step cards, an artifact wall and other workbench tools on top.

<a id="features"></a>

## Features

### Three additions in this fork

#### 1. Move the cursor between terminals from the keyboard

With several terminals open you can stay on the keyboard: while the cursor is in a terminal, <kbd>⌥</kbd><kbd>⌘</kbd>+arrow jumps to the neighbouring one. The chord is the one Ghostty users already know.

- <kbd>←</kbd> / <kbd>↑</kbd> go to the previous terminal, <kbd>→</kbd> / <kbd>↓</kbd> to the next, wrapping around at the ends.
- The order is the terminal list: splits in a tab in their layout order (left to right, or top to bottom when stacked), then on into the next tab.
- It works while you are typing in the terminal; the chord is not passed to the shell.
- On Windows and Linux it is <kbd>Ctrl</kbd><kbd>Alt</kbd>+arrow.
- To rebind: Settings → Keybindings → "Terminal: Focus Previous" / "Terminal: Focus Next".

<p align="center">
  <img src="assets/terminal-focus-dark.png" alt="Two terminals side by side; Option+Command+arrow moves the cursor between them" width="92%" />
</p>

#### 2. AI suggests a category for each thread, you decide

A model can take a first pass over the threads in "Unsorted", and you choose where each one goes.

- With the sidebar grouped by category, hover the "Unsorted" group header and click the sort icon (tooltip: "Sort unsorted threads with AI"). The first time five threads are unsorted, the sidebar also offers "Help me categorize" once.
- The model receives thread titles and the names of your categories. It does not read the conversations.
- In the "Suggested categories" dialog every thread has a one-line reason and a category dropdown. Pick a different category on the spot, or untick the threads you want left alone.
- Nothing moves until you press "Move N threads", and only ticked threads move. When no category fits, the model proposes a new one with keywords, and it is created only if you keep it.
- Threads you placed by hand are never moved by automatic filing. To change one later, right-click it → "Change category…", where you can also "Restore automatic filing".
- Choose the model in Settings → Threads → Sidebar categories, in the dropdown on the "Ask a model for suggestions" row. The default is "Cheapest ready model", and the dialog shows the model it used in the bottom-left corner.

<p align="center">
  <img src="assets/categorize-suggest-zh-dark.png" alt="Suggested categories dialog (Chinese UI): each thread has a checkbox, a reason and a category dropdown, with a Move 12 threads button" width="60%" />
</p>

#### 3. Open the Magpie library from the sidebar

[Magpie](https://github.com/yetone/magpie) includes a library for managing and searching skills, MCP servers and plugins. A magpie icon next to Settings in the sidebar footer opens the Magpie window, so you can look up a skill or an MCP server without leaving the workbench to find the app.

- Magpie must be installed on your Mac. If it is not, you get a prompt to install it.
- The entry exists only in the macOS desktop app. It is not shown on Windows, the web app or mobile.

<p align="center">
  <img src="assets/magpie-entry-dark.png" alt="The Magpie icon in the sidebar footer" width="50%" />
</p>

### A "Needs you" inbox and AI-sorted sidebar

- The top of the sidebar gathers **In progress** and **Needs you** items — approvals, questions, failed runs, new results — each with direct actions or a snooze (in an hour, tonight, tomorrow).
- Threads are grouped by topic by default, with General, Developer and Creator presets, or switch back to grouping by project.
- Sort the "Unsorted" group with AI: the model reads only thread titles, proposes a category with a reason for each, and you can change any of them before confirming (see item 2 above).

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

### Composer: model capsule, reasoning effort, session stats

- **Unified model capsule**: search models, switch providers, see remaining quota next to each model, press <kbd>Enter</kbd> in the search to pick a model and close the popup, and pick access mode (full access / auto / supervised) at the bottom.
- **Reasoning effort**: a single row of levels in the popup — click one or use the arrow keys.
- **Session stats bar**: rounds, steps, live tok/s, tokens and cache hit rate under the composer, with a breakdown of thinking vs. tool time.
- **Long-conversation handoff**: shows context usage, warns when it is nearly full, and drafts a handoff into a fresh thread.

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

## Install

### macOS (Apple Silicon)

1. Download `Aghanim-<version>-arm64.dmg` from [Releases](https://github.com/javaecrainbow/Aghanim/releases/latest) and drag `Aghanim.app` into Applications.
2. The build is unsigned, so macOS blocks the first launch: open **System Settings → Privacy & Security** and click "Open Anyway", or run:
   ```bash
   xattr -dr com.apple.quarantine /Applications/Aghanim.app
   ```
3. Use the agent CLIs you are already signed in to (Claude Code, Codex, Cursor, OpenCode, …).

### Windows (x64)

1. Download `Aghanim-<version>-x64.exe` from [Releases](https://github.com/javaecrainbow/Aghanim/releases/latest) and run it.
2. The installer is not code-signed, so Windows SmartScreen stops it once: click "More info" → "Run anyway".
3. Use the agent CLIs you are already signed in to (Claude Code, Codex, Cursor, OpenCode, …).

The Windows build does not include the WSL backend or the Magpie entry. The terminal shortcut is <kbd>Ctrl</kbd><kbd>Alt</kbd>+arrow.

> **Note**: Aghanim shares local data (threads, settings, keychain) with the official T3 Code, so your history carries over, but the two **cannot run at the same time** — quit one completely before opening the other. On Windows the two use the same application ID, so install only one of them. There is no in-app auto-update yet; get new versions from Releases.

## Logo

Three overlapping bars form the letter A: purple and blue legs with a cyan crossbar, and a white four-point star at the apex — several tools stacked into one. The full design kit (SVG, PNG, animations, favicons and generator scripts) lives in [`assets/brand/aghanim/`](assets/brand/aghanim/README.md).

## Development

Requires Node `26.13.1` (see `engines` in `package.json`).

```bash
vp i                      # install dependencies
vp run dev                # server + web
vp run dev:desktop        # Electron desktop app
vp run dist:desktop:dmg   # build the macOS installer
vp run dist:desktop:win:x64  # build the Windows installer
```

See [docs/operations/00_development.md](docs/operations/00_development.md) for more.

## License and credits

Built on [pingdotgg/t3code](https://github.com/pingdotgg/t3code) under the upstream [MIT license](LICENSE); not affiliated with the upstream project. T3 Code's trademarks and branding are not covered by the MIT license — see [TRADEMARK.md](TRADEMARK.md). The original upstream README is in [README.upstream.md](README.upstream.md).

"Aghanim" and "A 杖" come from a Dota item name; the logo artwork is original. Check trademark risk before any public release.

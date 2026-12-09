# 🎱 Desktop Pool

**Turn your desktop icons into billiard balls and play pool right on your desktop.**

Desktop Pool hides your real desktop icons, replaces them with a fullscreen billiard
table where your files and folders become physics-driven pool balls textured with
their real native icons, and restores your desktop exactly as it was when you exit.

[![CI](https://github.com/HelloRWA/desktop-pool/actions/workflows/ci.yml/badge.svg)](https://github.com/HelloRWA/desktop-pool/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Features

- 🎯 **Real icons, real files** — up to 15 desktop files/folders are racked in a
  triangle, each rendered with its native OS icon. Double-click any ball (or any
  pocketed file in the side panel) to open the underlying file.
- 🎱 **Full physics table** — matter.js simulation with cushion bounces, six
  pockets, friction, slingshot aiming and a power meter.
- 🛟 **Desktop always restored** — the original icon-visibility state is recorded
  before hiding and restored on every exit path, including crashes (a marker file
  triggers recovery on the next launch).
- 🖥️ **Cross-platform** — macOS, Windows and Linux from one codebase.
- ⌨️ **Keyboard** — `Esc` exits and restores the desktop, `R` re-racks.

## How it works

1. The main process scans your Desktop folder and extracts every item's native
   icon via Electron's `app.getFileIcon`.
2. It tells the OS to hide desktop icons using the native mechanism:
   - **macOS**: `defaults write com.apple.finder CreateDesktop false` (+ Finder restart)
   - **Windows**: the `HideIcons` registry value under `Explorer\\Advanced` (+ `SHChangeNotify`)
   - **Linux**: `gsettings` for GNOME / DING / Nautilus desktops (best-effort)
3. A frameless fullscreen window renders the pool table; the opaque window covers
   the desktop even if hiding icons is unsupported on a particular Linux setup.
4. On exit, the original setting is written back and Finder/Explorer refreshes.

## Install

Grab the installer for your platform from the
[Releases page](https://github.com/HelloRWA/desktop-pool/releases):

| Platform | Artifact | Notes |
| --- | --- | --- |
| macOS (Apple Silicon) | `.dmg` / `.zip` | Right-click → Open to bypass Gatekeeper (unsigned build) |
| Windows | `.exe` (NSIS) | SmartScreen may show an unknown-publisher warning |
| Linux | `.AppImage` / `.deb` | GNOME / Ubuntu desktops hide icons; KDE is visual-only |

## Develop

Requires Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev          # launch with hot reload
pnpm typecheck    # strict TypeScript check
pnpm test         # vitest unit tests (28 tests: physics rules, table geometry, OS command builders)
pnpm build        # production build into out/
pnpm dist:mac     # package for the current platform (also dist:win / dist:linux)
```

### Project layout

```
src/main/        Electron main: window lifecycle, desktop scan, icon hide/restore, IPC
src/preload/     contextBridge API (contextIsolation on, no Node in renderer)
src/renderer/    Canvas UI, matter.js engine, cue controls, game rules
tests/           Pure-logic unit tests
```

## Safety & privacy

- No network access and no telemetry. The app only reads files on your Desktop.
- Files are **never moved or modified** — only their icons are hidden at the OS level.
- The open-file IPC is restricted to paths returned by the desktop scan; the
  renderer cannot ask the main process to open arbitrary paths.
- If the process is killed, the stale marker in the app's `userData` directory is
  detected on next launch and the desktop is restored automatically.

## Known limitations

- Only the primary display is supported in v0.1.0.
- Desktops with more than 15 items rack the first 15 (folders first, then files,
  alphabetical); the rest stay listed in the side panel area.
- Linux icon hiding covers GNOME-family desktops. On KDE and other environments
  the table still covers the full screen, but native icons are not toggled.
- Installers are unsigned; see the platform notes above.

## Tech stack

Electron · TypeScript · matter.js · electron-vite · electron-builder · Vitest

## License

[MIT](LICENSE)

---

# 中文说明

**把桌面图标变成台球，直接在桌面上打一局。**

启动后应用会隐藏真实桌面图标，全屏呈现一张台球桌：桌面上的文件和文件夹（最多 15 个）
按三角阵型摆成球，球面带的是系统原生图标；物理碰撞、袋口、瞄准力度一应俱全。
退出时桌面图标按原样恢复——即使应用崩溃，下次启动也会通过标记文件自动修复。

- 双击静止的球（或侧栏中已入袋的条目）可打开对应文件
- `Esc` 退出并恢复桌面，`R` 重新摆球
- 母球落袋后点击台面空白处即可「手中球」放置
- 清台即胜利，HUD 统计杆数与用时

开发：`pnpm install` → `pnpm dev`；测试：`pnpm test`；打包：`pnpm dist:mac`（或 `win` / `linux`）。
Linux 下 GNOME 系桌面支持隐藏原生图标，KDE 等环境仅由全屏球桌覆盖。详见上文英文文档。

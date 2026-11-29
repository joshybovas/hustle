# Hustle

A desktop habit tracker that shows a month of daily habits as one grid. Two
versions — a men's build and a women's build — from one codebase.

Everything is stored on the computer. No accounts, no network, no analytics.

## Run the web UI

```bash
bun install
bun run dev                 # men's version  → http://127.0.0.1:5183
bun run dev --mode women    # women's version
```

While developing you can also switch looks with `?variant=women` (dev only; it
is ignored in packaged builds).

## Build the desktop apps

The desktop shell needs Rust (plus MSVC build tools on Windows, Xcode command
line tools on macOS) and WebView2 on Windows.

```bash
bun run tauri:dev:men       # run the men's app
bun run tauri:dev:women

bun run tauri:build:men     # installers: release/men
bun run tauri:build:women   # installers: release/women
```

Four installers come out of the two build commands: macOS `.dmg` for men and
women, Windows `.msi`/`.exe` for men and women. Both variants are named Hustle,
so they bundle to the same file names; each build copies its installers into
`release/men` or `release/women` (via `tools/collect-installers.mjs`) so one
build cannot overwrite the other. Builds are unsigned, so the OS shows a
security prompt on first open.

App IDs are `hustle.men` and `hustle.women`; each uses its own data folder.
Data lives in a JSON file (`hustle.json`) with atomic writes:

- macOS: `~/Library/Application Support/hustle.men` / `hustle.women`
- Windows: `%APPDATA%\hustle.men` / `hustle.women`

## Icons

The flat mark is generated as a 1024px PNG, then Tauri derives every size:

```bash
node tools/make-icons.mjs
bun run tauri icon tools/icon-men.png -o src-tauri/icons/men
bun run tauri icon tools/icon-women.png -o src-tauri/icons/women
```

## Layout

- `src/lib` — dates, scheduling, discipline score, streaks, storage, store
- `src/components` — dashboard, matrix, screens, setup, overlays
- `src/styles` — shared layout plus `men.css` / `women.css` tokens
- `src-tauri` — Rust shell: JSON storage, tray, notifications, reminder timer,
  start at login, window state

## Checks

```bash
bun run typecheck
bun run build:men
bun run build:women
```

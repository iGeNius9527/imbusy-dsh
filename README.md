# imbusy for DeepSeek Harness

[简体中文](README.zh-CN.md) · [Architecture and verification](docs/ARCHITECTURE.md) · [One-way updates](docs/SYNC.md)

Follow an order from checkout to delivery. Watch two teams receive their assignments, see a duplicate payment receipt stop the warehouse, then switch to the board to find the people waiting for a fix.

![Six projects connected by seven handoffs in the workspace](docs/preview-explore-en.png)

This desktop plugin adapts the scenarios of [imbusy](https://github.com/iGeNius9527/imbusy). The map, story tree, board and inspectors share one local simulation. The demonstration makes no model calls, runs no displayed commands and sends no orders or messages. All teams, artifacts and orders are fictional. Illustrations ship in the client.

## Install

Save your work, quit the desktop app, then run this from the folder containing the package. On macOS the DeepSeek Harness desktop app includes the CLI. On other platforms use the installed `dsh` executable.

```sh
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
"$DSH" plugin --profile desktop add "$PWD/imbusy-dsh-0.4.1.tgz"
```

Add `--offline` after `add` if dependencies are cached. Keep the archive at that location as the local profile references it. Relaunch the desktop app after installing.

Open **imbusy** in the left navigation. The number beside it is the total simulated headcount. Open the right sidebar in a conversation and select **imbusy workspace**. When the host also displays an **imbusy** header button, click it for a side panel or Shift-click it for the full workspace. The plugin settings card also opens a chosen scene and mode.

## Try it

1. Open **Timeline** and choose **Duplicates**. The warehouse has 1,154 receipts for 1,153 payments. Only verified totals appear below the map.
2. Click **Round 1**. Open order `0001` to trace the duplicate callback. Later the same order needs a replacement tracking number.
3. Jump to **Match orders**. Of the 1,200 orders, 1,130 have stock and 1,153 have payment. The intersection contains **1,086** orders. Filter the batch to inspect the other 114.
4. Choose **Order system upgrade** in the scene picker. Find Leo's fix on the board. Select the card, pause and press `b`. The same ticket is selected on the tree. Follow a dependency or open the report to inspect the change and its review.

![The same simulation on the software development board](docs/preview-kanban-en.png)

| Scene | What happens | Projects × agents |
| --- | --- | --- |
| `simple` | Write, illustrate and edit a store video | 1 × 3 |
| `software` | Reproduce duplicate orders, fix and test the checkout, request evidence, review and release | 1 × 8 |
| `parallel` | Three teams prepare independently | 3 × 5 |
| `handoff` | Sales delivers the list used to reserve stock | 2 × 5 |
| `rush` | A shop, bank, warehouse and courier handle one batch | 6 × 8 |

The first visit opens the rush scene at its first split. Software opens on the board by default. Settings can change headcount per project from 1 to 24, language, appearance, cycling and energy use. The previous seven views are available via **Settings → Open classic studio**.

## My work

Open **My work** in the toolbar or press `L`.

### Software development

Choose **Software development → Rust → Bug fix** and start the simulation. Eight people are fixing duplicate records after an interrupted file import. Select **Fix** to see who is waiting for Leo. Press `b` to see Code & tests next to the story tree. Pick a task to inspect its example file. For replacements, compare Before, Diff and After. Use **Retry** and **Handoff** to see one duplicate row become zero additional rows. Press `Enter` for the related tasks.

![Import retry and the affected tasks](docs/preview-development-en.png)

Choose a generic example or Rust, Web, Python, Go, JVM, C/C++, Swift or .NET. The task type selector and left/right arrow keys cover development, bug fixes, features, testing, documentation, releases and refactoring. The built-in Order system upgrade demo remains separate.

Optionally choose or drop a Git root. If the first 256 top-level names include `.git`, the app suggests a stack from project markers. Hosts may hide dotfiles. You can always select the stack manually. Press `r` to restore the suggestion. This workflow never scans on launch, enters `.git`, reads source or opens a branch file. Select the task type yourself. Branches, paths, patches, commands and test outcomes are fictional. A confirmed save retains generic selections and your labels, excluding detection clues.

### Batch work

Choose stock count, goods receiving, packing orders, sales orders, service requests or daily work. Edit the title, quantity, tasks and initial view. Enter a batch of 1 to 99,999 units, such as `80 boxes`, then start the simulation.

![Batch progress and task ownership](docs/preview-work-en.png)

- **Checklist**. Use Edit list or `T`. Paste 1–24 lines or choose a UTF-8 TXT or Markdown file up to 32 KiB. An optional first line starting with `# ` sets the title. Names appear on screen and are limited to 72 characters. Longer checklists keep the first and last steps and run the rest in three successive groups.
- **Profile suggestions**. Use Paste headings or `h` and try `arrivalDate,purchaseOrder,supplier,receivedQty`. Choose or drop an XLSX, CSV, TSV, TXT or MD file. Text headings are limited to the first line within 32 KiB, with UTF-8, GBK or BOM-marked UTF-16 support. For XLSX, only text from the first worksheet’s first row is matched. Formulas and numbers are skipped. The workbook limit is 64 MiB. The file name is a fallback. For a folder, only the first 256 top-level names are considered. Drop a folder if the host lacks a directory picker.
- **Inspect**. Click the chart or press Enter. Arrows and Home/End move through the last 90 simulated seconds. Up/Down select tasks at the frozen playhead. Esc or Enter restores playback. When 120 bins are logged and the checker reaches 34%, there are 40 checked and 80 pending. Retries add no duplicates. Use `z` or double-click for a task report.
- **Local plan**. Only Save followed by confirmation stores a single plain-text plan on this device. Load it explicitly or delete with the trash button. Headings, file names, paths, source data and the playhead are omitted. The plugin never writes to the selected source or the TUI configuration. Profile names and checklist text stay in the renderer.

## Controls

| Action | Keys |
| --- | --- |
| Select scene and mode | `e`, arrows, `Enter` or `Esc` |
| Board, explore, toggle | `w`, `u`, `b` |
| Map only, story only, both | `U`, `y`, `u` |
| Select tasks and projects | Arrows, Page Up / Page Down |
| Trace upstream or downstream, return to live focus | `<`, `>`, End |
| Inspect, search, filter | `z` or `Enter` in a demo or development, `/` or Cmd/Ctrl-K, `f` |
| Pause, next event, next exchange, speed | Space, `.`, `,`, `[ ]` |
| Tour projects, cycle scenes, advance a round | `o`, `x`, `r` |
| Switch language, appearance, settings, help | `I`, `d`, `s`, `?` |

Use these with focus inside the workspace. Buttons remain available when the host reserves a key. In a Harness composer, run `/imbusy help` to see local controls such as `/imbusy scene software`, `/imbusy cue changes`, `/imbusy mode explore`, `/imbusy pause` and `/imbusy resume`.

## Build and test

Use Node.js 22 or later with pnpm in the plugin repository. The TUI checkout and Blender are optional.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm run preview
pnpm pack
```

Open `output/preview.html` for a self-contained client preview. This uses a local adapter for the Harness slots. Use the installed plugin to check host commands, navigation and session integration.

Licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE).

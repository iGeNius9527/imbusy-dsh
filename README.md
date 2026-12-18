# imbusy for DeepSeek Harness

[简体中文](README.zh-CN.md) · [Architecture](docs/ARCHITECTURE.md) · [Upstream sync](docs/SYNC.en.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

Follow an order from checkout to delivery. Watch two teams receive their assignments, see a duplicate payment receipt stop the warehouse, then switch to the board to find the people waiting for a fix.

![Six projects connected by seven handoffs in the workspace](docs/preview-explore-en.png)

This desktop plugin adapts the scenarios and simulation rules of [imbusy](https://github.com/iGeNius9527/imbusy) for DeepSeek Harness. The miniature map, studio stages, story tree, Kanban board and inspectors share one local simulation clock. It makes no model calls, runs no displayed commands and sends no orders or messages. All teams, artifacts and orders are fictional. Illustrations ship in the client bundle.

## Install

Save your work, quit the desktop app, then run this from the folder containing the package. On macOS the DeepSeek Harness desktop app includes the CLI. On other platforms use the installed `dsh` executable.

```sh
DSH="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"
"$DSH" plugin --profile desktop add "$PWD/imbusy-dsh-0.5.0.tgz"
```

Add `--offline` after `add` if dependencies are cached. Keep the archive at that location because the local profile references its path. Relaunch the desktop app after installing.

Open **imbusy** in the left navigation. The number beside it is the total simulated headcount. Open the right sidebar in a conversation and select **imbusy workspace**. When the host displays an **imbusy** header button, click it for a side panel or Shift-click it for the full workspace. The plugin settings card also opens a chosen scene and mode.

## One simulation, two views

- **Explore** pairs a macro stage on the left with the **Story tree** on the right. Multi-project scenes display the **World tree** with isometric 3D locations, flowing shipments, circular verification markers and frosted route HUDs. Single-project scenes open a dedicated studio stage: a multi-track 16:9 promo preview for **Store video**, or a live syntax-highlighted patch and idempotency check for **Order system upgrade**. On the Story tree, selecting any task highlights its upstream and downstream dependency wires.
- **Kanban** organizes the same tasks into four status columns with ticket codes, task types, priorities, owners and grouped blocker banners. Switch between single-project and all-project views or cycle quick filters with `f`.
- **Task details** (`Enter` or double-click) open a five-stage lifecycle bar, handoff receipts, upstream/downstream links, acceptance evidence and timestamped round history.
- **Timeline** jumps directly to key incidents or scrubs across the round while pausing automatically during modal inspection.

![The same simulation on the software development board](docs/preview-kanban-en.png)

## Five built-in scenes

| Scene | What happens | Projects × agents |
| --- | --- | ---: |
| `simple` · Store video | Write, illustrate and edit a weekend mug promotion on a multi-track preview monitor | 1 × 3 |
| `software` · Order system upgrade | Reproduce duplicate orders, fix checkout idempotency, attach regression evidence and release | 1 × 8 |
| `parallel` · Shop preparations | Sales, stock and notifications prepare independently | 3 × 5 |
| `handoff` · Reserve stock | Sales delivers the order list used to reserve stock | 2 × 5 |
| `rush` · From order to delivery | A shop, bank, warehouse and courier process one batch of 1,200 orders | 6 × 8 |

The first visit opens `rush` at its initial split. `software` opens on the board by default. Settings adjust headcount per project (1 to 24), language, light/dark appearance, project tour, scene showcase and energy saver. The earlier seven-board view remains available under **Settings → Open classic studio**.

### Trace an order end to end

1. Open **Timeline → Duplicates**. The warehouse received 1,154 receipts for 1,153 payments. Unverified totals remain masked with a dash below the map.
2. Click **Round 1** and open order `0001` to inspect how the duplicate callback is deduplicated and verified, then follow the same order to its later replacement tracking number.
3. Jump to **Match orders**. Of the 1,200 seeded orders, 1,130 have stock and 1,153 have payment. Only the **1,086** orders in the intersection can be packed. Use the batch meter and filters to inspect the remaining 114 held orders.

## My work

Open **My work** in the toolbar or press `L`.

### Software development

Choose **Software development → Rust → Bug fix** and start the simulation. Eight teammates fix duplicate records after an interrupted file import. Select **Fix** to see which tasks are waiting on Leo. Press `b` to place **Code & tests** beside the Story tree. Select any teammate to inspect their syntax-highlighted example file (`+added / −removed` stats and **Before / Diff / After** toggle for replacements). Click **Retry** and **Handoff** to watch `1 duplicate row` become `0 new rows`.

![Import retry and the affected tasks](docs/preview-development-en.png)

- Choose a generic project or **Rust, Web, Python, Go, JVM, C/C++, Swift or .NET**, paired with **Development, Bug fix, New feature, Testing, Documentation, Release or Refactor** (`←` / `→`). The built-in `Order system upgrade` scene stays independent.
- Optionally pick or drop a Git root. When the first 256 top-level names include `.git`, project markers suggest a stack (`r` restores the suggestion). The plugin never scans on launch, enters `.git`, reads source files or inspects `HEAD`. Branches, file paths, patches, commands and test outcomes are fictional templates.

### Batch work

Choose **Stock count, Goods receiving, Packing orders, Sales orders, Service requests or Daily work**. Edit the work title, tasks, initial view and batch size (1 to 99,999 units, such as `80 boxes`), then start the simulation.

![Batch progress and task ownership](docs/preview-work-en.png)

- **Checklist** (`T` or **Edit list**): paste 1–24 lines or import a UTF-8 TXT / Markdown file up to 32 KiB. An optional leading `# Title` sets the work title; each task label is up to 72 characters. Lists longer than five items keep the first and last steps and run the middle tasks in three parallel handoff groups. Supplied labels appear on screen.
- **Profile suggestions** (`h` or **Paste headings**): try `arrivalDate,purchaseOrder,supplier,receivedQty`, or choose/drop an XLSX (up to 64 MiB, first row text only, skipping formulas and numbers), CSV/TSV/TXT/MD (first line within 32 KiB; UTF-8, GBK or BOM UTF-16) or folder (first 256 top-level names). Raw source values are never echoed or saved.
- **Inspect readings** (`Enter` or click the chart): `←` / `→` and `Home` / `End` scrub across the last 90 simulated seconds at centisecond precision while freezing playback; `↑` / `↓` cycle tasks. At `00:38.50` on a 120-bin stock count, 120 bins are logged and 34% checked rounds down to **40** checked and **80** pending. Retries never double-count.
- **Save and delete**: only **Save plan** followed by confirmation writes one plain-text plan to local storage for the current Harness profile, isolated from the TUI configuration. Delete it anytime with the trash button.

## Controls

| Action | Keys |
| --- | --- |
| Select scene and mode | `e`, arrows, `Enter` or `Esc` |
| My work, built-in demos | `L`, `e` |
| Board, explore, toggle | `w`, `u`, `b` |
| Map/stage only, story only, both | `U`, `y`, `u` |
| Select tasks and projects | Arrows, `PgUp` / `PgDn` |
| Trace upstream or downstream, resume follow | `<`, `>`, `End` |
| Task details, search, cycle board filters | `z` or `Enter`, `/` or `⌘K` / `Ctrl+K`, `f` |
| Pause, next event, next exchange, speed | `Space`, `.`, `,`, `[` / `]` |
| Tour projects, cycle scenes, next round | `o`, `x`, `r` |
| Language, light/dark, settings, help | `I`, `d`, `s`, `?` |

Use shortcuts with focus inside the workspace, or use the toolbar buttons if the host reserves a shortcut. In a Harness conversation input, slash commands such as `/imbusy scene software`, `/imbusy cue changes`, `/imbusy pause`, `/imbusy mode explore`, `/imbusy status` and `/imbusy resume` are also supported.

## Build and verify

Requires Node.js 22+ and pnpm. Neither the upstream TUI checkout nor Blender is required for normal builds, tests or packaging.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm run preview
pnpm pack
```

`output/preview.html` is a standalone offline preview using the same compiled client bundle with an in-memory Harness slot adapter. See [Architecture and verification](docs/ARCHITECTURE.md) for the 247-layout Playwright browser test suite and optional Blender 5 artwork rebuilds.

## License

Fictional teams, artifacts and events. This project is developed independently and is unaffiliated with third-party programming tool vendors. Dual-licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE) at your option.

# Contributing to imbusy-dsh

[简体中文](CONTRIBUTING.zh-CN.md) · [README](README.md) · [Architecture](docs/ARCHITECTURE.md) · [Upstream sync](docs/SYNC.en.md)

A good desktop simulation makes it effortless to see who is working, who is waiting on a handoff and what evidence unlocks the next step—whether in a full window or a 320px conversation sidebar.

## Run the offline preview

Install [Node.js 22+](https://nodejs.org/) and [pnpm](https://pnpm.io/). Neither the upstream Rust checkout nor Blender is needed to build, test or preview the plugin.

```sh
git clone https://github.com/iGeNius9527/imbusy-dsh.git
cd imbusy-dsh
pnpm install --frozen-lockfile
pnpm check
pnpm run preview
```

Open `output/preview.html` in a browser. Try `?scene=rush&mode=explore&cue=replay&lang=en`, press `Space` to pause, press `b` to switch between Explore and Kanban on the same ticket, and press `Enter` to open the task report.

When reporting an issue, please include the plugin version or commit hash, operating system, DeepSeek Harness version (or browser name for `preview.html`), viewport dimensions, steps to reproduce and expected vs. actual behavior. Redact personal paths, repository names and account details. For security vulnerabilities, see [SECURITY.md](SECURITY.md).

## Where to start

| Area | Entry points |
| --- | --- |
| Built-in scenes, roles & handoffs | `src/core/desk/catalog.ts`, `briefs.ts`, `plan.ts`, `frame.ts` |
| Seeded 1,200-order batch & audit trail | `src/core/desk/batch.ts`, `src/client/desk/Orders.tsx` |
| World map, studio stages & 3D artwork | `src/client/desk/World.tsx`, `art.ts`, `scripts/render-world.py` |
| Story tree & Kanban board | `src/client/desk/Work.tsx`, `Workspace.tsx`, `desk.css` |
| Software development & syntax tokens | `src/core/desk/{samples,development,development-plan}.ts`, `src/client/desk/{Development,syntax}.tsx`, `development.css` |
| Batch workflows, source matching & charts | `src/core/desk/{workflows,work,shift}.ts`, `src/client/desk/{WorkSetup,sources,Readings}.tsx`, `work.css` |
| DeepSeek Harness slots & host commands | `src/client/index.ts`, `controller.ts`, `src/host/{service,commands,tools}.ts` |

Keep the simulation strictly offline and deterministic:

- Zero model calls, zero external network requests and zero execution of displayed commands or patches.
- Keep `../imbusy` strictly read-only whenever performing one-way preset checks (`docs/SYNC.en.md`).
- Bound all rolling histories (such as the 90-second batch chart and RPC command buffer) and ensure continuous CSS/Web animations pause cleanly when `data-paused="true"` or `data-eco="true"`.

## Before opening a pull request

```sh
pnpm check
pnpm run preview
```

1. **Privacy & synthetic inputs**: test header paste, XLSX parsing and directory drops with distinct synthetic marker strings in filenames, data rows and unlisted entries, and verify none of those strings appear in the DOM, `localStorage` or host RPC payloads (`tests/workspace.test.tsx`, `tests/sources.test.ts`).
2. **247-layout browser regression**: serve `output/site` on `127.0.0.1:4178` and run `scripts/check-preview.js`, `scripts/check-work.js` and `scripts/check-development.js` via `playwright-cli` (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)). Verify zero horizontal/vertical overflow from `320px` dock width up to `1640px` fullscreen, both light and dark themes, and macOS traffic-light clearance.
3. **Original & neutral assets**: use fictional teams, orders and code templates. Keep real user sessions, third-party vendor logos and proprietary screenshots out of source files and previews. Document the license and attribution of any third-party dependency.
4. **Bilingual documentation**: when features, controls, commands or workflows change, update both English (`*.md`) and Simplified Chinese (`*.zh-CN.md`) documentation and refresh `docs/preview-*.png` when UI layouts change.

## License

By contributing to `imbusy-dsh`, you agree that your contributions will be dual-licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE), at the recipient's option.

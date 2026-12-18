# Runtime and verification

[简体中文](ARCHITECTURE.zh-CN.md) · [Upstream sync](SYNC.en.md) · [README](../README.md)

## Host and client

The package exposes a Cordis host plugin in `lib/index.js` and a lazy browser client in `lib/client.js`. The installed DeepSeek Harness application provides React, the module loader, navigation, themes and the connection service. The build inlines the stylesheets and all local WebP artwork. Running the plugin requires no preview server, external network access or Blender process.

The left panel, conversation header action, right sidebar tab and plugin settings card are registered by `src/client/index.ts`. A single controller exposes a cached snapshot through DSH's observable slot hooks. Each surface owns its local expanded pane and dialogs while sharing selection, scenario, filters, playback and appearance. An `IntersectionObserver` and `visibilitychange` listener attach the simulation clock only while a surface is visible. Holds from search, the scene picker, help, scrubbing, My work setup, batch readings and order inspection are reference-counted. Energy saver lowers the update rate and suppresses continuous ambient motion, and the client honors `prefers-reduced-motion`.

## Reproducible simulation

| Module | Responsibility |
| --- | --- |
| `src/core/desk/catalog.ts`, `briefs.ts` | Bilingual scenes, roles, project goals, artifact names, stage assignments and seven directed handoffs |
| `batch.ts` | Seeded 64-bit random stream, one cohort of 1,200 order IDs per round, initial and corrected manifests |
| `plan.ts` | Precomputed work spans, reviews, reversible corrections, transit intervals and topological event bookmarks |
| `frame.ts` | Project the same plan at any timestamp: active duties, dependencies, progress, lane, issues, verified metrics and search matches |
| `workflows.ts`, `work.ts`, `shift.ts` | Local templates, validation, dictionary matching, group handoff barriers and monotone per-batch readings |
| `samples.ts`, `development.ts`, `development-plan.ts`, `Development.tsx`, `syntax.tsx` | Fictional file examples, stack and intent choices, multi-language syntax tokens, test failures, fixes, retests and handoff |
| `WorkSetup.tsx`, `sources.ts`, `Readings.tsx` | User-selected files and headings, plan confirmation, 90-second history, keyboard scrubbing and dual-series charts |
| `src/client/desk/model.ts` | Playhead, saved preferences, reference-counted holds, task pinning, filters, mode and scenario transitions |
| `World.tsx`, `Work.tsx` | Isometric 3D locations, Bézier routes, circular route markers, single-project studio stages, Story tree wires and Kanban columns |
| `Report.tsx`, `Orders.tsx`, `Overlays.tsx` | Five-stage task lifecycle, receipts, order intersection meter, six-station order trace, search, scene picker and timeline |

The desktop timeline is a native TypeScript adaptation of `imbusy`. Independent preparation can proceed before an upstream receipt arrives, but unverified deliveries never count toward downstream joins. Intake is serialized to keep one-person teams feasible. Every packed order must pass both stock and payment checks. Seed `42` round 1 replays a duplicate payment callback (`1,154 / 1,153`) and a missing tracking ID, both linked to order `0001`. Subsequent groups of four rounds cycle through a clean batch, each single incident and a combined incident. Events can be scrubbed in either direction without replaying side effects.

## Local controls and data

`/imbusy` controls the workspace from a Harness conversation. Examples include `scene rush`, `cue replay`, `mode kanban`, `agents 8`, `status`, `pause`, `resume`, `speed 1.5` and `reroll`. A cue must exist in the active batch. The `imbusy_theater` host tool inspects or steps the local state without ever invoking a language model on its own.

Only the two exact plugin routes `/api/imbusy-dsh/get-state` and `/api/imbusy-dsh/dispatch` are registered. Visible clients sync their cursor during the 1.5-second poll after sequence, scene and headcount validation. Without a host connection the simulation continues locally.

Local preferences (`dsh.imbusy.desk.v2`) record only the chosen public scene, mode, size and language. The default patch disables workspace Git metadata lookup. The optional classic studio (`/tva`) retains the earlier multi-board views for compatibility.

### My work privacy and history

The renderer projects user-chosen inputs onto a fixed dictionary in memory without opening arbitrary OS paths:

- **Spreadsheets and headings**: the XLSX reader parses the ZIP directory in memory (capped at 64 MiB and 2,048 entries), decodes bounded XML prefixes from the first worksheet's first row, skips formulas and numbers, rejects DTDs and follows only internal worksheet relationships. Text headings (`CSV`, `TSV`, `TXT`, `MD`) read only the first line within 32 KiB (UTF-8, GBK or BOM UTF-16).
- **Directories**: at most 256 top-level entry names are checked. A literal `.git` entry selects a software template using known manifest names and file extensions, plus generic test, docs and CI clues. No file or subdirectory—including `.git` or `HEAD`—is opened. Task type is always chosen explicitly by the user.
- **Checklists and saved plans**: importing a checklist (`T`) is an explicit action whose labels appear on screen. Confirming **Save plan** writes one validated plain-text entry (`dsh.imbusy.work.v1`) in local storage. Source paths, filenames, raw cells, recognition clues and playhead position are never persisted or sent over host RPC.

For software workflows, patches and test commands are inert display strings highlighted by `syntax.tsx`. The first simulated test fails with `1 duplicate row`, reopening the author's task and blocking only its immediate dependents; after the retry passes with `0 new rows`, downstream tasks and final acceptance proceed.

For batch workflows, each stage waits for every member of the preceding stage. Quantities belong to the leads of the second and third stages (or the single worker on a one-item list), sampled at centisecond precision across a 90-second rolling window per batch. Retries and reviews never decrease the high-water mark or double-count units.

## Rebuild and verify

Run `pnpm check` for TypeScript, production bundles and Vitest. Run `pnpm run preview` to generate `output/preview.html` with an offline Harness slot adapter (supporting `scene`, `mode`, `size`, `lang`, `theme`, `surface=dock`, `surface=settings`, `pause`, `cue` and `ms` query parameters).

For browser layout and interaction regression checks, serve `output/site` on loopback and run the three Playwright suites (covering 100 demo layouts, 9 fullscreen widths, 60 batch workflow states and 78 software development states):

```sh
mkdir -p output/site
cp output/preview.html output/site/index.html
python3 -m http.server 4178 --bind 127.0.0.1 --directory output/site

playwright-cli -s=imbusy open 'http://127.0.0.1:4178/?pause'
playwright-cli -s=imbusy run-code --filename=scripts/check-preview.js
playwright-cli -s=imbusy run-code --filename=scripts/check-work.js
playwright-cli -s=imbusy run-code --filename=scripts/check-development.js
playwright-cli -s=imbusy close
```

3D miniature locations (8 scenes) and character portraits (24 avatars) are pre-rendered in `src/client/desk/art/` and can optionally be rebuilt with Blender 5 Cycles in background mode:

```sh
blender -b --factory-startup -t 6 -P scripts/render-world.py
```

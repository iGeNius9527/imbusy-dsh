# Runtime and verification

## Host and client

The package exposes a Cordis host plugin in `lib/index.js` and a lazy client in `lib/client.js`. The installed application owns React, the module loader, navigation, themes and the connection service. The build inlines the stylesheets and all local WebP artwork. Running the plugin requires no preview server or renderer process.

The left panel, conversation header, right tab and plugin settings are registered by `src/client/index.ts`. A single controller exposes a cached snapshot through DSH's observable slot hooks. Each workspace owns its expanded pane and dialogs. The main panel and side tab share selection, scenario, filters, playback and appearance. An intersection observer and page visibility listener attach the clock only for visible surfaces. Holds from search, the picker, help, scrubbing, My work setup, batch history and order inspection are reference counted. The controller stops its timers on disposal. Energy saver lowers the update rate, and the client respects reduced motion.

## Reproducible simulation

| Module | Responsibility |
| --- | --- |
| `src/core/desk/catalog.ts`, `briefs.ts` | Bilingual scenes, roles, project goals, artifact names, stage assignments and seven directed handoffs |
| `batch.ts` | Seeded 64-bit random stream, one cohort of 1,200 order IDs per round, first and corrected manifests |
| `plan.ts` | Precomputed work spans, reviews, reversible corrections, transport and event bookmarks in topological order |
| `frame.ts` | Project the same plan at any time. Determine visible duties, dependencies, progress, lane, issues, confirmed metrics and search matches |
| `workflows.ts`, `work.ts`, `shift.ts` | Local templates, validation, dictionary matching, assignment barriers and monotone per-batch readings |
| `samples.ts`, `development.ts`, `development-plan.ts`, `Development.tsx` | Fictional file examples, stack and intent choices, test failures, corrections, retests and handoff |
| `WorkSetup.tsx`, `sources.ts`, `Readings.tsx` | User-selected files and headings, plan confirmation, history, keyboard inspection and charts |
| `src/client/desk/model.ts` | Playhead, saved preferences, holds, task pinning, filters, mode and scenario changes |
| `World.tsx`, `Work.tsx` | Bézier routes, moving packages, project locations, task tree, shared selection and Kanban columns |
| `Report.tsx`, `Orders.tsx`, `Overlays.tsx` | Receipts, per-order history, acceptance evidence, search, scene picker and event navigation |

The desktop timeline is a native TypeScript adaptation. Independent preparation can occur before receipt, but it never counts as a verified input. The receiver serializes intake to keep one-person projects feasible. Each order must pass both stock and payment checks. The first batch replays a duplicate callback and a missing tracking ID. Both corrections refer back to the same eligible order. Subsequent groups of four include one clean round, each single incident and a combined incident. Events can be inspected in either direction without replaying side effects.

## Local controls and data

`/imbusy` controls the workspace. Examples include `scene rush`, `cue replay`, `mode kanban`, `agents 8`, `status`, `pause`, `resume`, `speed 1.5` and `reroll`. A cue must exist in the current batch. The `imbusy_theater` tool accepts scene and mode, inspection, stepping and configuration through the host. It never invokes a model on its own. Normal Harness conversations and any independently chosen model use are separate from the simulation.

Only the two exact plugin routes `/api/imbusy-dsh/get-state` and `/api/imbusy-dsh/dispatch` are registered. The visible client sends its cursor with the 1.5-second command poll. The host checks sequence, scene and size before accepting it. A bounded command history carries multi-step changes across a poll. In the absence of a connection the demonstration continues locally. The host cursor can lag behind the display until the next poll.

The local preference record `dsh.imbusy.desk.v2` contains the chosen scene, mode, size and language. Appearance and playback preferences reuse the existing controller storage. The default patch disables workspace metadata lookup. The optional classic workspace and `/tva` controls retain the previous simulation, layout settings and configuration fields for compatibility. The classic workspace can opt into reading a repository name and branch through the existing `useWorkspaceRepo` setting.

### My work privacy and history

The renderer projects each chosen source onto a fixed dictionary. The browser supplies an explicit file or directory handle. It opens no arbitrary OS paths. The XLSX reader uses the ZIP directory in memory, caps the file at 64 MiB and 2,048 entries, and decodes only bounded XML prefixes. It skips formulas, rejects DTDs and follows only internal worksheet relationships. For a directory it reads at most 256 top-level names. A literal `.git` name selects a project template, with known manifest names and extensions choosing a stack. Tests, docs and top-level CI markers can add generic clues. No directory entry is opened, including `.git` pointers or HEAD. The renderer neither requests access on launch nor infers a task type from a branch. Without the marker, batch matching skips dot names and temporary files. Importing a checklist is a separate explicit action. Treat imported labels as public on-screen text.

A confirmation writes one plain-text `dsh.imbusy.work.v1` entry, validated on both write and load. There is no automatic save or automatic opening of a personal checklist. The regular desk preference keeps the previous public demo. The RPC configuration contains only the opaque `work` scene tag, number of agents, mode and classic flag. The host also sees the ordinary playhead and controls. It cannot reconstruct private labels or volume. Status is deliberately generic. Change the checklist length in the editor and use its timeline for private cues.

For development the renderer projects every example from the stack, task type and slot. Patches and test labels are inert strings. The first simulated check adds a duplicate and reopens the import task. Only its immediate dependents show a blocking error. After the retry passes with zero additional rows, handoff, QA and final review can proceed. This workflow uses the same playhead and task focus as batch work, with no quantity chart. A confirmed save may include the selected stack and intent. The built-in order demo is independent.

For batch workflows each stage waits for every member of the preceding stage. The leaders of the second and third stages own the quantities. For two tasks they are the first and second workers, and one worker combines both on a one-item list. The history is projected from the original task spans at centisecond precision. The current second uses the current position, earlier seconds use their last centisecond. Replay and approval cannot reduce the high-water mark or add the same units twice. The chart is bounded to 90 samples, resetting at each new batch.

## Rebuild and inspect

Run `pnpm check` for TypeScript, the production bundles and Vitest. Run `pnpm run preview` to create a single offline HTML file with an in-memory Harness slot adapter. Query parameters can specify `scene`, `mode`, `size`, `lang`, `theme`, `surface=dock`, `surface=settings`, `pause`, `cue` and `ms`. With a cue, the time is relative to its start. The adapter has no real account, model connection or command gateway.

For browser regression testing, serve only the preview page on loopback from the repository root. Run the CLI lines in a second terminal with Playwright CLI installed. Stop the local server after testing.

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

The first script checks 100 combinations of size, language, scene and mode, plus nine fullscreen widths. The second checks 60 editor, history, task and board layouts with private synthetic lists and validates pause and resume. The third checks 78 layouts, including the full disclosure at the default Mac window height, covering all nine project stacks, the same playhead and selected example across modes, and the failed check through to final acceptance. An installed Harness smoke test should also verify the left navigation count, theme, session header, settings, right tab and exact host RPC routes. Use an isolated `DSH_HOME` when testing a disposable Web profile. Never distribute the test home or temporary access URLs.

Art can be rebuilt with Blender 5 in background mode using `blender -b -t 6 -P scripts/render-world.py`. Eight miniature locations and 24 portraits are already provided. Rendering is optional.

[Read-only upstream workflow](SYNC.md) · [中文使用说明](../README.zh-CN.md)

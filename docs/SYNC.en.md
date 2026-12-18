# One-way upstream sync

[简体中文](SYNC.md) · [Architecture](ARCHITECTURE.md) · [README](../README.md)

`../imbusy` defines the upstream TUI scenarios, roles and simulation invariants. It is strictly a **read-only reference**. All plugin source code, 3D artwork, tests, documentation and archives are maintained in this repository. Routine installs, builds, tests and runs never access the upstream checkout.

## Current reference baseline

Version `0.5.0` aligns with upstream commit `d7065dd9fbc260544413c8687ded985fcd074702` (five demos introduced from `d696e72`, batch workflows from `1a41ba6`). It verifies all people, tasks, fulfillment rules, six batch profiles, software development templates across 9 stacks × 7 task types (45 patches), and pairs them with desktop-native Blender Cycles 3D artwork, multi-language syntax highlighting and single-project studio stages. Uncommitted edits or later commits in `../imbusy` are outside the current sync baseline.

Every sync records the full upstream commit hash and inspects upstream changes strictly read-only without touching working-tree files or Git locks:

```sh
git --no-optional-locks -C ../imbusy status --short --branch
base=d7065dd9fbc260544413c8687ded985fcd074702
rev=$(git --no-optional-locks -C ../imbusy rev-parse HEAD)
git --no-optional-locks -C ../imbusy diff --stat "$base" "$rev"
node scripts/read-catalog.mjs --check --rev="$rev"
node scripts/read-work.mjs --check --rev="$rev"
```

## Sync mapping

| Upstream source (read-only) | Plugin module | Verification target |
| --- | --- | --- |
| `README.md` / `README.zh-CN.md` & scene specs | `src/core/desk/catalog.ts`, scene picker | 5 scenes, default sizes and modes, objectives |
| `src/content/demo.rs`, `demo/people.rs`, `atlas/scenes/{software,rush}.rs` | `src/core/desk/briefs.ts` | 8 projects × 24 bilingual names, tasks and acceptance rules |
| `src/sim/rng.rs`, `src/sim/atlas/fulfillment.rs` | `src/core/desk/batch.ts` | Same 1,200-order cohort, independent stock & payment, intersection, same-batch retries |
| Handoffs, task groups, review rules & tests | `src/core/desk/{plan,frame}.ts` | Dependencies, delivery order, exact blocked branches, re-verification after repair |
| Kanban, World tree & Story tree behavior | `src/client/desk/` | Shared playhead and selected task across desktop split views |
| `src/local/workflow.rs`, `recognize.rs` | `src/core/desk/{workflows,work}.ts` | 6 batch profiles + software, 35 steps, 15 header signals, volume & label bounds |
| `src/local/software.rs`, `git.rs` | `src/core/desk/{samples,development,development-plan}.ts`, `Development.tsx`, `syntax.tsx` | 9 stacks, 7 task types, 45 syntax-highlighted patches, failure, retest and handoff |
| `src/local/ledger.rs`, checklist groups & counters | `src/core/desk/shift.ts`, `WorkSetup.tsx`, `Readings.tsx` | 1–24 checklist items, group barriers, 90s samples, checked cap and retry dedup |
| Slash commands & preview entrypoints | `src/host/`, `scripts/preview.mjs` | Scene, cue, pause and status parity |

The two importer scripts read only static preset data (`read-work.mjs` invokes `read-development.mjs`). When `--rev` is supplied, eight Rust source files are read via `git --no-optional-locks show` without running Cargo or modifying upstream files. After reviewing diffs, regenerate and verify inside the plugin directory:

```sh
node scripts/read-catalog.mjs --rev="$rev"
node scripts/read-work.mjs --rev="$rev"
node scripts/read-catalog.mjs --check --rev="$rev"
node scripts/read-work.mjs --check --rev="$rev"
pnpm check
pnpm run preview
```

The only generated files are `src/core/desk/briefs.ts`, `src/core/desk/workflows.ts` and `src/core/desk/samples.ts`, written via atomic temp-file replacement after realpath verification.

Desktop UX remains adapted to DeepSeek Harness: there is no implicit working-directory startup scan; software teams launch from **My work** while keeping the multi-company demo as default; folder matching inspects only top-level names upon explicit selection or drop without opening `.git` or `HEAD`; and saved plans stay isolated in Harness local storage.

## Pre-release checklist

1. Verify business numbers: seed `42` round 1 produces `1,200` orders, `1,130` reserved, `1,153` paid and `1,086` eligible for packing.
2. Compare Explore and Kanban at identical scenes, rounds, team sizes and cues while preserving desktop-native split panes, studio stages and 3D artwork.
3. Verify a `120`-bin stock count at `34%` checked yields `40` checked and `80` pending; test 1-, 2- and 24-item checklists across language and view toggles.
4. Run the narrow dock, full desktop window, bilingual and light/dark browser checks, and refresh `docs/preview-*.png`.
5. Verify **My work → Software development → Rust → Bug fix**: Leo fixes `1 duplicate row` while Maya and Ravi wait, then `0 new rows` unblocks handoff.
6. Package strictly inside this repository and confirm `git --no-optional-locks -C ../imbusy status --short --branch` shows zero upstream changes.

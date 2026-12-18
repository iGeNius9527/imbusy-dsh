# Changelog

[简体中文](CHANGELOG.zh-CN.md) · [README](README.md)

All notable changes to this project are documented in this file. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.0] - 2026-12-19

### Added

- **Single-project desktop studio stages**: **Store video** (`simple`) in Explore mode now displays a 16:9 promo preview monitor with twin ceramic mugs and a three-track timeline (`SCRIPT / VISUAL / MASTER`) synchronized with the Story tree; **Order system upgrade** (`software`) displays the selected teammate's live syntax-highlighted patch and a double-click idempotency check card.
- **Multi-language syntax highlighting**: `src/client/desk/syntax.tsx` highlights keywords, types, strings, numbers, comments, attributes and function calls across all 9 technology stacks and 45 example patches, paired with `+added / −removed` diff statistics and a `$ ` command card.
- **Task lifecycle & batch intersection telemetry**: Task details (`Report.tsx`) include a five-stage progress pill bar and a proportional fulfillment breakdown bar; order inspection (`Orders.tsx`) includes a visual intersection meter (`Stock & paid / One check only / Neither`); Story tree (`Work.tsx`) highlights active upstream and downstream dependency wires, and desktop Kanban cards display ticket identifiers.
- **Complete bilingual open-source documentation**: Added paired English and Simplified Chinese `CHANGELOG`, `CONTRIBUTING`, `SECURITY`, `docs/ARCHITECTURE` and `docs/SYNC` guides.

### Changed

- **3D miniature artwork**: Rebuilt all 8 architectural locations and 24 character portraits in Blender 5 Cycles (`scripts/render-world.py`) with glass transmission, warm interior emission, brushed metal trims, subsurface skin scattering, fabric sheen and dual eye catchlights.
- **World tree routes & desktop surfaces**: Decoupled route verification and incident markers from the non-uniform SVG into circular `1:1` badges with animated transit flow dashes, frosted-glass map HUDs and refined light/dark surface tokens.
- **Modal animation isolation**: Pausing playback freezes only continuous simulation animations while keeping dialog and drawer entry transitions responsive.

## [0.4.1] - 2026-12-18

### Added

- Native DeepSeek Harness workspace integrating the main panel, left sidebar headcount badge, session header action, right-sidebar companion tab, plugin settings card, global shortcut (`Cmd/Ctrl+Shift+I`), `/imbusy` slash commands and `imbusy_theater` local tool.
- Five seeded collaboration scenarios (`simple`, `software`, `parallel`, `handoff`, `rush`) aligned with upstream `imbusy` commit `d7065dd9fbc260544413c8687ded985fcd074702`, sharing one playhead and task selection across Explore and Kanban.
- End-to-end 1,200-order cohort fulfillment (`1,130` reserved, `1,153` paid, `1,086` matched) with duplicate callback deduplication, missing tracking ID resends and six-station per-order audit trails.
- **My work** (`L`) supporting 9 software technology stacks × 7 task types and 6 batch operations profiles, privacy-preserving header/XLSX/folder dictionary matching, 1–24 item custom checklists, centisecond 90-second dual-series readings and explicit local plan storage.
- Standalone offline HTML preview (`scripts/preview.mjs`) and 247-state Playwright browser layout and interaction verification suites.

# Security Policy

[简体中文](SECURITY.zh-CN.md) · [README](README.md) · [Architecture](docs/ARCHITECTURE.md)

## Offline simulation

`imbusy-dsh` makes no external network requests, collects no telemetry and invokes no language models. All displayed commands, code patches, receipts and order counts are inert in-memory simulation data. Neither the browser client nor the Cordis host service executes displayed shell commands, evaluates spreadsheet formulas or modifies user repositories. Rolling histories (batch readings, events and host command queues) enforce fixed memory bounds.

## Local inputs and screen sharing

- **No startup scanning**: opening DeepSeek Harness or launching the `imbusy` workspace never scans the host filesystem or reads workspace Git metadata by default (`cordis.patch.yml` disables repository lookup unless explicitly opted into by the legacy classic view).
- **Bounded file and folder recognition**: when you explicitly paste headings (`h`) or select/drop a file or folder in **My work**:
  - Text headings (`CSV`, `TSV`, `TXT`, `MD`) read at most the first line within a 32 KiB prefix.
  - Spreadsheets (`XLSX`) are capped at 64 MiB and 2,048 ZIP entries in memory. Only bounded XML text from the first worksheet's first row is matched against a static keyword dictionary; formulas, numeric cells, external links and DTDs are skipped or rejected.
  - Directories inspect at most 256 top-level entry names provided by the browser handle. No files or subdirectories—including `.git` or `.git/HEAD`—are opened.
  - Only matched dictionary concepts and generic stack templates reach the UI. Raw filenames, paths and cell values are discarded immediately.
- **On-screen custom text and local storage**: importing a checklist (`T`) or editing task names and work titles intentionally displays your supplied text on screen. Use presentation-safe labels when sharing your screen. Only clicking **Save plan** and confirming stores a single plain-text plan under `dsh.imbusy.work.v1` in the current Harness profile's local storage (including chosen profile, volume, unit, custom labels, or selected software stack and task type, while omitting source paths and recognition clues). Use the trash button in **My work** to delete the saved plan at any time.

## Reporting a vulnerability

Please report security or privacy vulnerabilities privately through the repository's [GitHub Security Advisories](https://github.com/iGeNius9527/imbusy-dsh/security/advisories/new) form rather than opening a public issue. Provide minimal reproduction steps using synthetic data, omitting personal files, private paths and unredacted screenshots. We aim to acknowledge and triage reports within 48 hours.

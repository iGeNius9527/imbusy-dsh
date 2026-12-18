# imbusy-dsh 开发约定 / Development Conventions

## 中文约定

- 本目录是 DeepSeek Harness 桌面插件。相邻的 `../imbusy` 是独立的 TUI 上游。用户明确要求上游只读，所有同步都从 TUI 单向进入本插件。
- 只读查看上游源码、文档和历史。不要在上游执行生成、构建、测试、格式化、安装、提交等会写文件或改 Git 状态的操作。不要改动上游未提交文件。
- 在本目录选择确定的上游提交号，给 `node scripts/read-catalog.mjs` 和 `node scripts/read-work.mjs` 同时传入 `--rev=<完整提交号> --check` 比对人员、任务、岗位和开发示例。`read-work.mjs` 同时检查开发者模板。核对变更后再去掉 `--check` 生成插件数据。所有产物、测试、截图和打包都留在本项目。普通构建与运行无需上游存在。
- 对齐业务规则、人物、交接、问题与核验结果。按桌面应用的交互和视觉能力设计表达。保持离线模拟、同一任务切换视图、纯演示不执行示例命令。开发小组仅在用户选择或拖入项目目录时匹配顶层名称，不读取真实代码或分支。
- 详见 [同步说明](docs/SYNC.md)。

## English Conventions

- This repository is the DeepSeek Harness desktop plugin. Any adjacent `../imbusy` directory is the standalone upstream TUI checkout and must be treated as **strictly read-only**; all preset updates flow one-way from the TUI into this plugin.
- Inspect upstream source files, docs and Git history read-only (`git --no-optional-locks`). Never generate, build, test, format, install or commit inside `../imbusy`, and never alter uncommitted upstream files.
- Pin a full upstream commit hash and run `node scripts/read-catalog.mjs --rev=<full-sha> --check` and `node scripts/read-work.mjs --rev=<full-sha> --check` from this directory to verify people, tasks, batch profiles and software patches. After reviewing diffs, drop `--check` to update generated data. Keep all builds, tests, screenshots and archives inside this repository; routine builds and runs do not require the upstream checkout.
- Preserve business rules, personas, handoffs, incidents and verified arithmetic while designing interactions and visuals natively for a modern desktop app. Keep the simulator offline, share the same task and playhead across views, never execute displayed commands, and match at most top-level entry names when a user explicitly selects or drops a project directory (never opening `.git` or real source code).
- See [One-way upstream sync](docs/SYNC.en.md).

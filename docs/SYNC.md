# 上游同步

`../imbusy` 提供 TUI 的需求、场景与规则。它是只读参考。插件的源码、资源、测试、文档和打包文件都在本目录中维护。普通的安装、构建、测试和运行都不会打开上游。

## 当前对照基线

0.4.1 对照提交 `d7065dd9fbc260544413c8687ded985fcd074702`。五个演示以 `d696e72` 为起点，批量岗位来自 `1a41ba6`。本次复核人员、任务和批量规则，并同步软件开发岗位、九种技术栈、七种任务类型和示例改动。参考范围固定在这次提交。后续编辑和工作区未提交的文件不在本次同步范围内。

每次同步都在插件目录记录参考的完整提交号。只读检查上游变化，未提交内容原样保留。

```sh
git --no-optional-locks -C ../imbusy status --short --branch
base=d7065dd9fbc260544413c8687ded985fcd074702
rev=$(git --no-optional-locks -C ../imbusy rev-parse HEAD)
git --no-optional-locks -C ../imbusy diff --stat "$base" "$rev"
node scripts/read-catalog.mjs --check --rev="$rev"
node scripts/read-work.mjs --check --rev="$rev"
```

## 更新范围

| 上游阅读位置 | 插件维护位置 | 验收点 |
| --- | --- | --- |
| `README.zh-CN.md` 和场景说明 | `src/core/desk/catalog.ts`、场景选择器 | 五种场景、默认人数和视图、示例目标 |
| `src/content/demo.rs`、`demo/people.rs`、`atlas/scenes/{software,rush}.rs` | `src/core/desk/briefs.ts` | 8 个项目，每个 24 组姓名、任务与验收文案 |
| `src/sim/rng.rs`、`src/sim/atlas/fulfillment.rs` | `src/core/desk/batch.ts` | 同批订单、独立库存和付款、交集、重发不换批 |
| 交接、任务分组、复核规则和测试 | `src/core/desk/{plan,frame}.ts` | 依赖、交付顺序、实际受阻分支、修正后再验收 |
| 看板、世界树、故事树的产品行为 | `src/client/desk/` | 同一任务、同一进度，桌面交互和左右分栏可独立适配 |
| `src/local/workflow.rs`、`recognize.rs` | `src/core/desk/{workflows,work}.ts` | 六个批量岗位和软件开发，共 35 个基础步骤、15 组表格线索、数量与名称限制 |
| `src/local/software.rs`、`git.rs` | `src/core/desk/{samples,development,development-plan}.ts`、`Development.tsx` | 9 种技术栈、7 种任务类型、45 组示例改动，失败、复测和交接 |
| `src/local/ledger.rs`、清单分组和核验规则 | `src/core/desk/shift.ts`、`WorkSetup.tsx`、`Readings.tsx` | 1–24 个任务、组间交接、90 秒采样、核对量上限与重试去重 |
| 命令入口和导出示例 | `src/host/`、`scripts/preview.mjs` | 场景、跳转、暂停与桌面展示一致 |

两个导入入口仅处理预设数据。`read-work.mjs` 会调用 `read-development.mjs` 一起核验示例。指定版本时通过 `git --no-optional-locks show` 读取提交里的八份 Rust 文本，禁用自动下载对象，不运行上游程序。短片的英文岗位、附件名和界面文案由插件维护。上游格式变化时先核对解析规则，遇到项目或人数变化会中止。确认目录差异后在插件目录运行以下命令。

```sh
node scripts/read-catalog.mjs --rev="$rev"
node scripts/read-work.mjs --rev="$rev"
node scripts/read-catalog.mjs --check --rev="$rev"
node scripts/read-work.mjs --check --rev="$rev"
pnpm check
pnpm run preview
```

唯一的持久输出是插件中的 `src/core/desk/briefs.ts`、`src/core/desk/workflows.ts` 和 `src/core/desk/samples.ts`。脚本检查目标目录的真实路径，通过新建临时文件再原子替换，避免沿链接改写已有文件。上游位置不同时，把只读源码目录作为位置参数传入。对于没有 Git 的源码副本，可以省略 `--rev` 直接只读比对文件。常规同步建议固定版本。

桌面交互保持独立。Harness 没有 TUI 启动目录的语义。开发小组由「我的工作」打开，保留默认跨公司演示。只有用户主动选择或拖入目录时才匹配顶层名称，不进入 `.git`、不读取 HEAD，不自动推断分支类型。用户直接选择任务类型。岗位方案经确认才保存在插件本机存储中。插件不打开 TUI 配置或写入它的保存目录。文件选择、预览、曲线回看均在渲染端完成。

## 核对再交付

1. 对齐人物、任务和业务结果。固定种子 42 的第一批应出现 1,200 笔订单、1,130 笔备货、1,153 笔付款、1,086 笔同时通过。
2. 用相同场景、轮次、人数和关键片段比较看板与探索。桌面播放时长、鼠标操作、分栏和插画独立设计，不要求毫秒时间或终端字符排版一致。
3. 验证盘点 120 个库位时，核对进度 34% 对应 40 个已核对、80 个待复核。测试 1 人、2 人和 24 人清单，切换语言与视图后保留用户文字和所选任务。
4. 检查窄侧栏、完整主窗口、中英文和明暗主题。更新本项目的示例截图和基线记录。
5. 用「我的工作 → 软件开发 → Rust → 缺陷修复」验证 8 人小组。测试失败时，程浩修复问题，陈雨和阿杰等待。复测通过后新增 0 行，后续任务继续。核对示例文件、看板与故事树中的负责人。
6. 仅在插件目录打包。最后用上面的只读 Git 命令比对上游工作区。不要在上游构建、导出、写报告、切分支或提交更改。

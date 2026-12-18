# 运行机制与验证说明

[English](ARCHITECTURE.md) · [上游同步](SYNC.md) · [中文主页](../README.zh-CN.md)

## 宿主与客户端分层

安装包在 `lib/index.js` 暴露 Cordis 宿主插件，在 `lib/client.js` 提供按需加载的浏览器端界面。已安装的 DeepSeek Harness 应用负责提供 React、模块加载器、主导航、主题服务与连接通道；构建脚本会将样式表与全部本地 WebP 3D 美术资源内联进客户端产物。插件运行时无需启动预览服务器、无需联网，也不依赖 Blender。

`src/client/index.ts` 向宿主注册左侧主面板、会话顶栏快捷入口、会话右侧边栏标签页、插件配置卡片以及全局快捷键。单一控制器通过宿主的响应式插槽钩子分发快照：主界面与侧栏小窗各自维护独立的放大分栏与弹窗状态，同时共享选中任务、场景、筛选条件、时间轴与外观设置。`IntersectionObserver` 与页面可见性监听确保仅在视图可见时挂载模拟时钟；搜索、场景选择、帮助、拖动进度条、「我的工作」编辑、批次读数与订单明细的自动暂停采用引用计数管理。节能模式会降低刷新率并关闭持续环境动效，同时完整遵循系统的 `prefers-reduced-motion` 设置。

## 可复现的本地因果模拟

| 模块 | 职责 |
| --- | --- |
| `src/core/desk/catalog.ts`、`briefs.ts` | 中英双语场景、角色分工、项目目标、交付文件名、五阶段映射与 7 条有向交接路线 |
| `batch.ts` | 固定种子的 64 位随机流、每轮 1,200 笔模拟订单、首次交付与修正后的核验清单 |
| `plan.ts` | 拓扑序预计算的任务工时、审查区间、可逆返工、3 秒传输窗口与关键事件书签 |
| `frame.ts` | 在任意毫秒投影同一计划：当前职责、上下游依赖、进度、看板列、异常、已核验指标与搜索索引 |
| `workflows.ts`、`work.ts`、`shift.ts` | 本地工作流模板、输入校验、固定词典匹配、分组交接屏障与单调不减的批次读数 |
| `samples.ts`、`development.ts`、`development-plan.ts`、`Development.tsx`、`syntax.tsx` | 9 种技术栈与 7 类任务的虚构文件补丁、多语言语法高亮、首次测试失败、修复复测与下游放行 |
| `WorkSetup.tsx`、`sources.ts`、`Readings.tsx` | 用户主动选择的表头与目录识别、方案二次确认、90 秒百毫秒采样历史与双折线图回看 |
| `src/client/desk/model.ts` | 播放头、本地偏好、暂停引用计数、任务锁定、看板筛选及场景 / 模式无损切换 |
| `World.tsx`、`Work.tsx` | 微缩 3D 场景地图、贝塞尔传送路线、正圆状态锚点、单项目创作与工程舞台、故事树因果连线与四列看板 |
| `Report.tsx`、`Orders.tsx`、`Overlays.tsx` | 五阶段生命周期条、交接回执、订单交集比例尺、单笔订单六站追踪、全局搜索与时间线抽屉 |

桌面端时间轴是 `imbusy` 规则的原生 TypeScript 实现。下游项目可在收到上游文件前先行开展本地准备，但未经核验的交付绝不会计入合流条件；接收端串行处理输入以保证 1 人团队同样可走完全程。打包环节要求同一订单同时通过库存与付款两项核验：固定种子 `42` 的第 1 批会重现「一笔付款两张回执（`1,154 / 1,153`）」与「快递单号缺失」两起异常，且均关联到尾号 `0001` 的合格订单；后续每 4 轮依次覆盖无异常、两类单一异常与复合异常。向任意方向拖动时间轴均可无副作用地精确回看。

## 本地控制与隐私边界

在 Harness 会话中可通过 `/imbusy` 控制工作台，例如 `scene rush`、`cue replay`、`mode kanban`、`agents 8`、`status`、`pause`、`resume`、`speed 1.5` 与 `reroll`。宿主侧 `imbusy_theater` 工具仅读取或步进本地模拟状态，绝不主动发起大模型调用。

宿主仅注册 `/api/imbusy-dsh/get-state` 与 `/api/imbusy-dsh/dispatch` 两条精确 RPC 路由。可见客户端按 1.5 秒周期同步游标，离线或无宿主连接时演示照常在本地运行。常规偏好 `dsh.imbusy.desk.v2` 仅记录公开场景、展示模式、人数与界面语言；默认补丁关闭工作区仓库元数据读取。兼容旧版的七视图保留在经典工作台（`/tva`）中。

### 「我的工作」隐私保护与读数规则

渲染端仅在内存中将用户主动提供的文件或表头投射到固定词典，不打开任意系统路径：

- **表格与表头**：XLSX 解析器在内存中读取 ZIP 目录（上限 64 MiB、2,048 个条目），仅解码首张工作表首行的有限 XML 文本前缀，跳过公式与数值，拒绝 DTD 并仅跟随工作簿内部关系；文本表头（`CSV`、`TSV`、`TXT`、`MD`）仅读取首行前 32 KiB（支持 UTF-8、GBK 与带 BOM 的 UTF-16）。
- **项目文件夹**：最多读取顶层前 256 个名称。检测到字面量 `.git` 时，仅凭已知清单文件名与扩展名推荐技术栈，并提取测试、文档或 CI 等通用线索；绝不打开 `.git`、`HEAD` 或任何源码文件，任务类型始终由用户手动选择。
- **自定义清单与方案保存**：导入任务清单（`T`）是独立的主动操作，所填标题与任务名会直接显示在界面上。仅当点击「保存方案」并二次确认后，才在当前 Harness 本地配置写入一条经校验的明文记录 `dsh.imbusy.work.v1`。源文件路径、文件名、原始单元格数据、识别线索与播放进度均不会保存，也不会发往宿主 RPC。

在软件开发流程中，补丁与测试命令均为由 `syntax.tsx` 着色的静态展示文本。首次模拟测试会因「重试多写 1 行」失败并重新打开修复任务，仅阻塞其直接下游；复测以「新增 0 行」通过后，交接、回归测试与最终验收继续推进。

在批量任务流程中，每一阶段均等待上一阶段全员完成后放行。第二、第三阶段负责人（1 人清单合并为同一人）分别对应「已登记」与「已核对」两条曲线，按百毫秒精度保留本批最近 90 秒采样；返工与复核不会压低历史峰值，也不会重复累加同一批数量。

## 构建、回归测试与美术重渲染

运行 `pnpm check` 完成 TypeScript 类型检查、生产包构建与 Vitest 单元测试；运行 `pnpm run preview` 生成单文件离线预览 `output/preview.html`（支持 `scene`、`mode`、`size`、`lang`、`theme`、`surface=dock`、`surface=settings`、`pause`、`cue` 与 `ms` 查询参数）。

浏览器多尺寸布局与交互回归测试仅在本地回环地址挂载预览页，通过 Playwright CLI 依次校验 100 种演示布局、9 种全屏宽度、60 个批量任务状态与 78 个软件开发状态：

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

8 座微缩建筑与 24 位 3D 角色头像已预渲染在 `src/client/desk/art/` 目录中；如需使用 Blender 5 Cycles 在后台重新生成美术素材，可运行：

```sh
blender -b --factory-startup -t 6 -P scripts/render-world.py
```

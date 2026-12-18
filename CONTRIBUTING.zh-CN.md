# 参与 imbusy-dsh 开发

[English](CONTRIBUTING.md) · [中文主页](README.zh-CN.md) · [实现与验证](docs/ARCHITECTURE.zh-CN.md) · [上游同步](docs/SYNC.md)

一个好的桌面协作工作台，应当无论在宽屏主窗口还是 320px 会话侧栏中，都能让人一眼看清谁在处理、谁在等待交接，以及哪份核验凭证能解开阻塞。修正一处窄栏溢出、改进一条双语文案或补充一项回归测试，都是有价值的贡献。

## 在本机运行离线预览

安装 [Node.js 22+](https://nodejs.org/) 与 [pnpm](https://pnpm.io/)。日常构建、测试与预览均不需要上游 Rust 仓库或 Blender。

```sh
git clone https://github.com/iGeNius9527/imbusy-dsh.git
cd imbusy-dsh
pnpm install --frozen-lockfile
pnpm check
pnpm run preview
```

用浏览器打开生成的 `output/preview.html`（例如附加 `?scene=rush&mode=explore&cue=replay&lang=zh`），按空格暂停，按 `b` 在探索与看板之间定位同一张任务卡，按 `Enter` 查看五阶段任务详情。

提交问题反馈时，请附上插件版本或提交号、操作系统、DeepSeek Harness 版本（若为独立预览请注明浏览器）、窗口尺寸、操作步骤以及预期与实际表现，并隐去个人目录、私有仓库名和账户信息。若涉及安全隐患，请改按[安全说明](SECURITY.zh-CN.md)私密反馈。

## 模块导览

| 修改方向 | 入口文件 |
| --- | --- |
| 内置场景、角色分工与交接状态机 | `src/core/desk/catalog.ts`、`briefs.ts`、`plan.ts`、`frame.ts` |
| 1,200 笔种子订单批次与六站追踪 | `src/core/desk/batch.ts`、`src/client/desk/Orders.tsx` |
| 世界树微缩地图、单项目舞台与 3D 美术 | `src/client/desk/World.tsx`、`art.ts`、`scripts/render-world.py` |
| 故事树因果连线与四列看板 | `src/client/desk/Work.tsx`、`Workspace.tsx`、`desk.css` |
| 软件开发补丁与多语言语法高亮 | `src/core/desk/{samples,development,development-plan}.ts`、`src/client/desk/{Development,syntax}.tsx`、`development.css` |
| 批量岗位、表头 / 目录词典识别与曲线回看 | `src/core/desk/{workflows,work,shift}.ts`、`src/client/desk/{WorkSetup,sources,Readings}.tsx`、`work.css` |
| DeepSeek Harness 插槽挂载与斜杠命令 | `src/client/index.ts`、`controller.ts`、`src/host/{service,commands,tools}.ts` |

请始终保持模拟器的离线确定性边界：

- 零模型调用、零外部网络请求，绝不执行界面展示的示例命令或代码补丁。
- 执行上游预设比对时，严格遵守 `docs/SYNC.md` 的单向只读规范，绝不修改 `../imbusy`。
- 所有滚动历史（如 90 秒批次采样与 RPC 命令队列）须设容量上限；当 `data-paused="true"` 或开启节能模式时，持续环境动画必须停止运行。

## 提交拉取请求前

```sh
pnpm check
pnpm run preview
```

1. **隐私与脱敏测试**：请使用虚构的表头、文件夹和任务清单编写测试，在文件名、数据行和额外目录项中放入唯一标记字符串，验证它们绝不会出现在界面 DOM、`localStorage` 或宿主 RPC 请求中（参阅 `tests/workspace.test.tsx` 与 `tests/sources.test.ts`）。
2. **247 项浏览器多尺寸回归**：在本地 `127.0.0.1:4178` 托管 `output/site`，使用 `playwright-cli` 依次运行 `scripts/check-preview.js`、`scripts/check-work.js` 与 `scripts/check-development.js`（详见[实现与验证](docs/ARCHITECTURE.zh-CN.md)），确保从 `320px` 窄侧栏到 `1640px` 全屏、中英文、明暗主题及 macOS 窗口红绿灯区域零溢出、零重叠。
3. **原创与中立素材**：使用虚构团队、虚构订单与原创视觉素材，请勿引入真实会话数据、第三方厂商商标或受版权保护的产品截图；引入任何第三方依赖时须核实许可证兼容性。
4. **中英双语同步**：功能、快捷键、斜杠命令或流程变更时，请同步更新英文（`*.md`）与简体中文（`*.zh-CN.md`）文档；界面布局有明显变化时一并更新 `docs/preview-*.png`。

## 许可

向 `imbusy-dsh` 提交代码、文档或其他内容，即表示你同意接收者可任选按 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE) 许可使用你的贡献。

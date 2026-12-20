# 本地开发与提交

从[首页](README.md)完成安装。已装 nvm 时可用 `nvm use` 选择 [.nvmrc](.nvmrc) 中的版本。项目使用 ESM、npm 锁文件和 Node 内置测试框架。改游戏规则和页面无需启动 Blender。

## 一次改动怎么完成

1. 启动 `npm run dev`。修改时在开发服务器上查看页面，不直接打开源码目录里的 HTML。
2. 给要修改的行为补一个可复现用例。物理测试使用秒和场地单位。涉及随机星星时传入固定种子的随机函数。先运行相关测试，再修改实现。
3. 修改规则时核对 [游戏架构](docs/architecture.md) 和玩法说明。改模型时参考 [建模流程](docs/blender.md)，确认生成的 GLB 与脚本同步。改变构图时同步检查手机与桌面。
4. 运行 `npm run format`、`npm run check`。涉及界面、Three.js 或资源时，再运行 `npm run test:browser`。具体环境与手工复查步骤见[测试与发布](docs/testing.md)。
5. 提交前查看 `git diff --cached --stat` 和 `git diff --cached --check`。说明修改动机、验证命令与仍需真机确认的行为。可见的界面变化附同尺寸前后截图。

## 开发命令

| 命令 | 作用 |
| --- | --- |
| `npm ci` | 从锁文件安装依赖 |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run format` / `npm run format:check` | 写入或检查 JS、CSS、HTML 与项目配置的格式 |
| `npm test` | 运行单元和集成测试，不启动浏览器 |
| `npm run check` | 格式检查、单元测试与覆盖率、集成测试、构建并校验分享包 |
| `npm run test:browser` | 对已构建的网页和离线文件运行 Chrome 回归 |
| `npm run build` / `npm run preview` | 构建站点与离线文件，或预览最近一次构建 |
| `npm run share` | 重新构建并打包离线游戏和示例贺卡 |
| `npm run export` | 从已保存的本地 Blender 工程更新 GLB |
| `npm run assets` | **覆盖本地 Blender 工程和 GLB**，适合首次建模或更新脚本后重建 |

改 Python 时可用 `ruff check art` 和 `ruff format --check art`，格式设置见 [ruff.toml](ruff.toml)。建模脚本通过 Blender 自带的 Python 运行。

## 维护约定

- 游戏规则放在 `src/game/`。不要在这里读取 DOM、摄像机或系统时间。通过参数传递输入、时间与随机源。
- 页面负责切换状态和消费事件。反馈动画与音效不直接决定收集、落水或通关结果。
- 可重建的 `dist/`、ZIP 和 `art/Snowfall.blend` 留在本地。GLB、建模脚本、背景与许可证随版本管理。手工编辑模型时保留工程备份，并把要长期保留的调整同步回脚本。
- 新增运行资源时，同时更新 [离线清单](tools/inline.js) 并验证无网环境。修改依赖时一并提交 `package-lock.json`，检查新增许可及锁文件中的下载地址。

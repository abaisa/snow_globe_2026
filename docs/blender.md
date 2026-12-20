# 从零开始改雪景球

[返回首页](../README.md) · [渲染与冰场](architecture.md)

## 第一次打开工程

只改网页时直接使用 [village.glb](../public/models/village.glb)。需要改模型时，先安装 npm 依赖，再运行 Blender。下列流程已在 Blender 5.3.1 上验证。

| 手头的内容 | 命令 | 结果 |
| --- | --- | --- |
| 新克隆的仓库，或改过 Python 建模脚本 | `npm run assets` | 重建并覆盖 `art/Snowfall.blend` 和网页 GLB |
| 在 Blender 中改过模型并已保存 | `npm run export` | 读取磁盘中的工程，仅更新 GLB |

**已有手工改动时，先另存备份。** 这两个命令都会启动独立的 Blender 后台进程，不会读取前台窗口中尚未保存的内容。仓库忽略本地工程和自动备份。要让其他开发者能重建手工改动，需要将它们同步回脚本。

macOS 默认查找应用程序目录中的 Blender，其他环境会从 PATH 查找 `blender`。也可以指定可执行文件。

```sh
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender" npm run assets
```

1. 打开生成的 `art/Snowfall.blend`。右上角的大纲视图可以按名字查找对象。按住鼠标中键旋转视图，滚轮缩放。
2. 先选 `Bakery`，按 S，输入 `1.05`，按 Enter 确认。G 用于移动，R 用于旋转，Esc 可取消当前操作。
3. 保存工程后运行 `npm run export` 与 `npm run test:integration`。刷新浏览器，分别检查球外构图和进场后的建筑位置。
4. 若直接改代码，可以从 [village.py](../art/village.py) 末尾的 `skater("Pip", ...)` 衣服颜色开始。重建后，已打开的 Blender 窗口需重新打开磁盘上的文件才能看到新模型。

## 从脚本到网页

[build.js](../art/build.js) 在临时目录生成原始 GLB，压缩成功后再更新网页资源。脚本建模采用 Three.js 坐标，写入 Blender 时把 `(x, y, z)` 换成 `(x, -z, y)`。

- 保留点域顶点颜色 `Tint` 和材质名。[export.py](../art/export.py) 在导出副本中烘焙短距离环境光遮蔽，保留源工程的配色。
- 前景的灯柱和礼物在导出时从 `Promenade` 和 `Presents` 中分出，名为 `SouthBank` 和 `SleighGifts`。脚本按连通块的平均局部 Y 坐标和 -1.55 的分界值分组。编辑时避免把两岸的网格焊在一起。
- 角色根节点为 `Pip`。保留 `PipBody`、`PipArmL/R`、`PipFootL/R` 的独立枢轴及 `Gondola`。压缩器保留这些节点和材质名称。浏览器用 Meshopt 解码。
- 玻璃、落雪、冰面反射和警示灯由 Three.js 实时生成。最后的光照与构图应在网页中检查。

## 可选的 Blender MCP

已有 [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) 时，可以在 3D 视口按 N，在侧栏查看本地连接。开发时使用过 2.6.7 版，服务名为 `blender`。用 `codex mcp get blender` 检查本机注册情况。多个实例同时打开时，操作前先核对响应实例的文件名、场景名和未保存状态。

该插件可以执行 Python。仅在本机使用时保持监听回环地址 `127.0.0.1:9876`，不用时可在侧栏停止。游戏运行、测试和批量导出均可独立完成。

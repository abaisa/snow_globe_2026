# 雪境奇旅 · 圣诞愿望

一个用 Blender 和 Three.js 制作的单人竖屏网页游戏。旋转雪景球看钟楼背后的缆车，点击玻璃球滑进冰场。送完礼物后，可以把喜欢的角度和一句祝福保存成圣诞贺卡。

<p>
  <img src="docs/globe.webp" width="320" alt="玻璃雪景球与圣诞村庄">
  <img src="docs/rink.webp" width="320" alt="红白缺口和雪花光圈围绕的单人冰场">
</p>

[开发与提交](CONTRIBUTING.md) · [游戏架构与调参](docs/architecture.md) · [Blender 入门](docs/blender.md) · [测试与发布](docs/testing.md) · [贺卡样图](share/圣诞快乐.jpg)

## 运行

推荐 Node.js 24，最低 22.12。使用支持 WebGL 2 和 WebAssembly 的现代浏览器。仓库已附网页模型，启动游戏无需安装 Blender 或配置 MCP。

```sh
git clone https://github.com/abaisa/snow_globe_2026.git
cd snow_globe_2026
npm ci
npm run dev
```

打开终端打印的地址，通常为 [http://localhost:5173](http://localhost:5173)。手机建议竖握，桌面和横屏设备上画面以 9∶16 居中。

## 玩一局

拖动球体旋转，选择「放大欣赏」后可以双指缩放或使用滚轮。返回首页，点击球体或「进入雪景球」开始游戏。

| 玩法 | 目标 |
| --- | --- |
| 圣诞送礼 | 先拿红礼盒，再把它送到亮起的雪花光圈。送完五份即可通关，没有时限。 |
| 追光拾星 | 在 45 秒内收集 12 颗金星。 |

- 轻点目标可自动滑行。拖得越远加速越快，松手继续滑，反向拖动刹车。也支持触屏摇杆、鼠标、WASD 和方向键。
- 左右和下方的红白虚线是缺口。落水后 1.2 秒在中央复活，分数和手中的礼盒保留，拾星倒计时继续。
- 打开玩法说明或切到后台会暂停计时。切换玩法会重新计分。音乐默认关闭，点音符开启。

## 离线分享

运行 `npm run share` 会构建下列文件。贺卡在本地生成，可以从首页或结算页保存 2160 × 3840 的 JPEG。压缩包使用仓库中的默认样图。

| 输出 | 用法 |
| --- | --- |
| `share/雪境奇旅.zip` | 发给朋友。解压后用浏览器打开其中的 HTML。 |
| `dist/Snowfall.html` | 单文件离线游戏，包含模型、背景、字体与第三方许可。 |
| `dist/index.html` 和配套资源 | 部署到静态网站，适合手机通过链接访问。 |

## 仓库导航

| 位置 | 内容 |
| --- | --- |
| [src/main.js](src/main.js) · [index.html](index.html) | 页面入口、状态切换、帧循环 |
| [src/game](src/game) | 单局规则、冰面物理、缺口几何 |
| [src/ui](src/ui) | 输入、计分提示、音乐、贺卡与样式 |
| [src/render](src/render) | Three.js 场景、材质、玻璃、冰湖和动画 |
| [art](art) · [public](public) | 建模与导出脚本、网页运行资源 |
| [tests](tests) · [tools](tools) | 单元测试、集成测试、浏览器回归、离线打包 |

## 资源说明

建筑、角色和装饰由 [建模脚本](art/village.py) 生成。背景使用 ImageGen 制作，见[生成提示词](art/background.md)。标题使用 Ma Shan Zheng 的四字子集。字体和第三方代码的许可分别见 [OFL.txt](public/OFL.txt) 与 [third-party.txt](public/third-party.txt)。项目原创内容暂未指定开源许可。

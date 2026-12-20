# 从拖动到落水

[返回首页](../README.md) · [测试说明](testing.md)

游戏使用同一个 Three.js 场景展示球外和冰场。一个 `Game` 实例只表示一局游戏，独立于浏览器和渲染器。首页旋转雪景球、放大欣赏和制作贺卡都不会推进游戏时间。

## 一帧经过哪些模块

```mermaid
flowchart LR
    A["键盘、手指、鼠标"] --> B["ui/controls.js"]
    B --> C["main.js 帧循环"]
    C --> D["game/game.js 单局规则"]
    D --> E["game/physics.js 滑行"]
    E --> F["game/rink.js 冰缘"]
    D --> G["状态与事件"]
    G --> H["ui/hud.js 与 sound.js"]
    G --> I["render/world.js 与 objectives.js"]
```

1. [controls.js](../src/ui/controls.js) 区分轻点、拖动、摇杆与球外手势。按下位置是这次拖动的原点。轻点由 [world.js](../src/render/world.js) 将屏幕坐标投射到冰面。点击悬空的礼盒或星星时先匹配投影位置，避免滑到物体后方。
2. [main.js](../src/main.js) 维护 `home`、`focus`、`card` 和 `playing` 界面状态。镜头完全进入后才推进物理。玩法说明打开、页面不可见或本局结束都会暂停推进。切到后台会清空输入，恢复时重置帧时间基准。
3. [Game.advance](../src/game/game.js) 每帧最多接收 0.2 秒，拆成不超过 1/90 秒的步长，每步独立采样输入。这样短时卡顿不会让角色直接越过礼盒。长期低于 5 帧每秒时，游戏计时会慢于墙上时钟。
4. `Game.step` 先推进位移，再判定冰缘。越过缺口时跳过拾取，其他区域则检查目标。拾星最后一步按剩余时间截断，恰好在截止时收齐仍算胜利。
5. 帧循环依次消费 `collect`、`deliver`、`star`、`fall`、`respawn`、`win` 或 `timeout` 事件并清空队列。渲染层读取角色和目标位置，界面层显示分数、倒计时和警告。

## 调整冰上手感

以场地坐标为单位，时间使用秒。X 向右，Y 向上，Z 指向镜头。归一化拖动长度 `u` 从 0 到 1，`v` 为当前速度大小。以下值对应 [physics.js](../src/game/physics.js) 与 [controls.js](../src/ui/controls.js)。

| 想改变的体验 | 当前设置 | 修改后要检查 |
| --- | --- | --- |
| 轻点与拖动的区分 | 6 个 CSS 像素以内算轻点，满幅为画布宽度的 21%，最多 114 像素 | 手指抖动和短划 |
| 短拖精度 | 推力为 `16.4 × (0.35u + 0.65u^1.65)` | 提高指数会减弱中小幅度的推力 |
| 松手滑行 | 减速度含低速摩擦项、`1.25v` 和 `0.124v²` | 满速 7.2 时松手，约滑 3.26 个单位 |
| 转向和刹车 | 单独抑制垂直于输入的速度，反向推力最多增加 70% | 反向拉满约滑 0.68 个单位，斜向不超速 |
| 轻点自动滑行 | 接近目标时按剩余距离限制速度，手动输入取消目的地 | 点击边缘目标不能因惯性误落水 |

对比恒定加速度、线性推力和非线性推力时，使用相同的出发位置与输入时长。短拖需要可控，松手需要明显的滑行距离，反向输入又要能在缺口前停住。当前方案分开调节这三项。回归数值见 [game.test.js](../tests/unit/game.test.js)。

设计参考包括 [Hypersect 的摇杆响应曲线](https://blog.hypersect.com/interpreting-analog-sticks/)、[New Movement Model 的转向设计](https://theorangeduck.com/page/new-movement-model) 和 [Breakaway 的滑冰机制](https://www.breakawayhockey.com/en-US/news/dev-updates/dev-stream-1-recap)。参数按本项目的冰场尺寸设定。

## 冰缘、复活与关卡

[冰缘定义](../src/game/rink.js) 同时供碰撞和 [lake.js](../src/render/lake.js) 使用。用 `hypot(x / 5, z / 7.55)` 计算归一化半径。半径大于 1 即越界。角度从靠近镜头的一端起算，朝右增加，单位为弧度。

- `GAPS` 定义三段缺口。修改半角后，红白标线、灯柱及落水判定会一起移动。受保护区域吸收法向冲击，保留切向速度。
- 手动滑行时按当前速度预测 0.45 秒后的位置。越过缺口的轨迹会触发红色警告。落水后停止接收方向输入，1.2 秒后回到原点，清空速度和点击目的地。
- 送礼依次读取 `routes` 中的礼物与终点坐标。拾星保持最多三个候选目标，避开中央复活点。新增路线后同步检查玩法说明、结算文案和浏览器测试的落点。
- [world.js](../src/render/world.js) 移动两岸并改变冰面比例，控制进场镜头和手脚动画。[objectives.js](../src/render/objectives.js) 管理礼盒、金星及冰痕。[card.js](../src/ui/card.js) 只在保存时重新渲染高清画面，随后恢复原画布。

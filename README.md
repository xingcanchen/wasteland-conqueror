<h1 align="center">废土征服者：404号避难所 · Wasteland Conqueror</h1>

<p align="center">
  《这游戏也太真实了》同人六角格战棋 · 非官方 · 免费 · 非商业
</p>

<p align="center">
  <a href="https://github.com/xingcanchen/wasteland-conqueror/releases/latest"><b>下载 Windows 版</b></a>
</p>

| | |
|---|---|
| ![封面](docs/screenshots/title.jpg) | ![战役大厅](docs/screenshots/hall.jpg) |
| ![第一关战场](docs/screenshots/battle.jpg) | ![关于本作](docs/screenshots/about.jpg) |

> 游戏只有中文。English summary at the bottom.

## 这是什么

以晨星LL 网络小说《这游戏也太真实了》为背景的同人战棋。玩法学《世界征服者 4》的六角格回合制，按原著时间线考据。

- **战役模式**：112 关。正史主线 67 关，从原著第 69 章打到第 1074 章（废土纪元 211～215 年）；另有军团线 15 关、外传 7 关、狂潮线 23 关，从别的阵营那一边打原著里的仗。
- **三档难度**：萌新、老玩家、硬核，每关通关前一档才解锁下一档。
- **纪年征服模式**：6 个剧本（211～215 年），挑一个势力在大地图上自由征战，有外交和国策树。最大的是 212 年全大陆：76×49 格、54 座城、15 个势力。
- **兵种和将领**：123 个兵种、91 名原著将领。打仗攒军功，在司令部晋升精英部队和将领军衔。

## 下载和运行

到 [Releases](https://github.com/xingcanchen/wasteland-conqueror/releases/latest) 下载：

| 文件 | 说明 |
|---|---|
| `WastelandConqueror-1.0.0-win.zip` | 完整游戏，约 254 MB，解压后约 428 MB |

1. 把压缩包整个解压（右键 → 全部解压缩），不要在压缩包里直接双击。
2. 打开解压出来的“废土征服者”文件夹，双击 `废土征服者.exe`，不用安装。游戏没有数字签名，第一次打开时 Windows 可能提示“已保护你的电脑”：点“更多信息 → 仍要运行”。
3. 需要 64 位的 Windows 10 或更新的系统。没有 Mac、Linux、手机版。

## 操作

| 场景 | 操作 |
|---|---|
| 战场 | 左键拖拽平移、滚轮缩放；点我方蓝色部队后，点青色高亮格移动、点橙色敌军格攻击（先移动再攻击）；Esc 关闭弹窗或取消选中 |
| 剧情通讯 | 点任意处，或按空格 / 回车，看下一条 |
| 战役大厅地图 | 滚轮缩放，放大后按住左键拖动 |
| 全屏 | F11 或 Alt+回车 |

## 存档

存档在游戏文件夹里的 `userdata` 文件夹。整个游戏文件夹拷到别处，存档跟着走；删掉 `userdata` 就是从头开始。游戏放在写不进去的位置（比如 `C:\Program Files`）时，存档改存到 `%APPDATA%\WastelandConqueror`。

## 声明

- 非官方、非商业同人作品，免费分享，禁止倒卖或收费转载。
- 原著是晨星LL 的网络小说《这游戏也太真实了》。人物、世界观和剧情归原作者所有；游戏里有名字的人物台词大多直接引用原著原话。
- 战役大厅的地图底图和纪年征服大地图的地形，都取自群友绘制的《太真实了》地图，已获作者授权使用。
- 立绘和兵牌用本机出图模型生成（主要是 Krea2），属于 AI 生成图像。
- 配乐由 Claude 用代码写谱，MuseScore 4 的 Muse Sounds 音色渲染；战场音效剪自 Sonniss GDC 免费音效包的真实录音。
- 制作分工：
  - 制作人定方向和玩法，按原著给 AI 纠错（人物设定、阵营关系、时间线），让 AI 重新规划战役（可玩关卡从 27 关扩到 112 关），提出三档难度、五大兵种、每个兵种不同的开火动画、电脑回合可调速和快进、司令部的军功晋升和精英部队、将领养成（逐关入伍、军功招募、技能和擅长兵种）、友军和将领上限、征服模式的外交规则和国策树、电脑回合镜头跟随等设计，挑选画风、界面、封面、地形画法和配乐的版本，试玩找问题、定难度目标，各关兵量和回合数里拿不准的由制作人逐条拍板。没有写代码，也没有画图。
  - 第一版（12 月 3 日）是 Google Antigravity 里的 Gemini 写的：六角格引擎、界面、最早 3 关和第一批立绘。
  - 12 月 5 日起 Claude Code 总负责：大部分关卡和界面、纪年征服模式，对照原著逐句核对台词，调度其他 AI、读改动、跑测试。
  - Codex（GPT）做了敌方 AI，城市、科技、建造规则，三档难度的规则、难度模拟和调参，一部分关卡数据和原著考据简报，也做代码审查。
  - Gemini 当顾问，出独立方案，写了一部分对白初稿和润色。
- 原作者、地图作者或其他权利方如认为不妥，请开 [Issue](https://github.com/xingcanchen/wasteland-conqueror/issues) 联系，会及时下架。

## 关于这个仓库

仓库里是游戏的完整源代码和素材：`src/`（游戏逻辑和界面，React + TypeScript）、`public/`（图片和声音）、`desktop/`（Electron 桌面版外壳）。不含原著电子书、“地图包”文件夹，以及开发过程中的内部文档和工具脚本。

- 代码以 [MIT 许可](LICENSE) 发布，只限源代码。原著相关内容（人物、世界观、剧情、引用的原文）、地图图片、AI 生成的图片、音乐和音效都不在许可范围内。
- 用到的库：React、lucide-react；桌面版外壳是 Electron 45。

### 从源码构建

需要 Node.js 22.12 或更新的版本。

```bash
npm install
npm run dev        # 开发模式，然后用浏览器打开 http://localhost:5173
npm test           # 跑测试
npm run pack:win   # 出 Windows 桌面版，输出到 release/
```

开发模式的存档存在浏览器里（按 `http://localhost:5173` 这个地址分开存），和桌面版的存档不通用。

## English

An unofficial, free, non-commercial fan strategy game based on the Chinese web novel *这游戏也太真实了* by 晨星LL. Hex-grid, turn-based, in the style of *World Conqueror 4*: a 112-stage campaign that follows the novel's timeline, plus a sandbox "chronicle conquest" mode with 6 scenarios. The game text is Chinese only. Windows 64-bit; download from [Releases](https://github.com/xingcanchen/wasteland-conqueror/releases/latest), unzip, and run `废土征服者.exe`.

Characters, world and plot belong to the novel's author; named characters mostly speak lines quoted from the novel. The campaign-hall map images and the terrain of the conquest maps come from a fan-made map drawn by a fellow fan in our group, used with permission. Portraits and unit art were generated with local AI image models (mainly Krea2). Music was written as code by Claude and rendered with MuseScore 4 + Muse Sounds; battle sound effects are edited from real recordings in the Sonniss GDC free audio bundles. The source code is MIT-licensed; the novel's content, the map images, the AI-generated art, the music and the sound files are not. If you are a rights holder and object to anything here, please open an issue and it will be taken down.

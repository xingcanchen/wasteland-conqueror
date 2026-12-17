// 关于本作 / 致谢：封面“关于本作 · 致谢”面板、战役大厅地图角落的署名和战区简介里的地图来源都从这里取。
// 版本号要和 package.json 的 version 一致（about.test.ts 会查）。

export const GAME_VERSION = "1.0.0";

export const REPO_URL = "https://github.com/xingcanchen/wasteland-conqueror";

/** 战役大厅地图底图的作者 */
export const MAP_AUTHOR = "群友";   // 作者暂不留名（12-17 制作人定），以后有真名只改这里

/** 战役大厅地图角落常驻的署名 */
export const MAP_CREDIT = `地图底图：${MAP_AUTHOR}绘制（已获授权）`;

export interface AboutSection {
  title: string;
  lines: string[];
}

export const ABOUT_SECTIONS: AboutSection[] = [
  {
    title: "同人声明",
    lines: [
      "本作是晨星LL 网络小说《这游戏也太真实了》的非官方、非商业同人游戏，免费分享，禁止倒卖。",
      "人物、世界观和剧情归原作者所有；游戏里有名字的人物台词大多直接引用原著原话。",
    ],
  },
  {
    title: "地图底图",
    lines: [`战役大厅的地图底图和纪年征服大地图的地形，都取自${MAP_AUTHOR}绘制的《太真实了》地图，已获作者授权使用。`],
  },
  {
    title: "制作分工",
    lines: [
      "制作人：定方向和玩法，按原著给 AI 纠错（人物设定、阵营关系、时间线），让 AI 重新规划战役（可玩关卡从 27 关扩到 112 关），提出三档难度、五大兵种、每个兵种不同的开火动画、电脑回合可调速和快进、司令部的军功晋升和精英部队、将领养成（逐关入伍、军功招募、技能和擅长兵种）、友军和将领上限、征服模式的外交规则和国策树、电脑回合镜头跟随等设计，挑选画风、界面、封面、地形画法和配乐的版本，试玩找问题、定难度目标，各关兵量和回合数里拿不准的由制作人逐条拍板。没有写代码，也没有画图。",
      "第一版（12 月 3 日）：Google Antigravity 里的 Gemini，做了六角格引擎、界面、最早 3 关和第一批立绘。",
      "12 月 5 日起总负责：Claude Code，做了大部分关卡和界面、纪年征服模式，对照原著逐句核对台词，调度其他 AI、读改动、跑测试。",
      "Codex（GPT）：敌方 AI，城市、科技、建造规则，三档难度的规则、难度模拟和调参，一部分关卡数据和原著考据简报，代码审查。",
      "Gemini（顾问）：出独立方案，写了一部分对白初稿和润色。",
    ],
  },
  {
    title: "美术与声音",
    lines: [
      "立绘和兵牌用本机出图模型生成（主要是 Krea2），属于 AI 生成图像。",
      "配乐：Claude 用代码写谱，MuseScore 4 的 Muse Sounds 音色渲染。",
      "战场音效：剪自 Sonniss GDC 免费音效包的真实录音。",
    ],
  },
];

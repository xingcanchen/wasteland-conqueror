/**
 * 全部音乐、音效的清单：游戏里每个会出声的地方都在这里有一条。
 * 文件放在 public/assets/audio/<分类>/<文件名>.mp3；同一条有多个版本时文件名后加 _1、_2…，播放时随机挑一个。
 * ready = 文件已经放进去；还没有文件的条目播放器直接跳过，不发请求（测试会核对这两边一致）。
 * 风格参照《世界征服者4》：音乐是军乐、管弦加打击乐，音效短促有力；不做任何人物配音。
 */

import type { CampaignLineId } from "../engine/types";

export type SoundBus = "music" | "sfx" | "ui";

export interface SoundCue {
  id: string;
  bus: SoundBus;
  /** 中文名，给制作清单和设置面板看 */
  label: string;
  /** 制作说明：听起来像什么、多长 */
  brief: string;
  /** 文件数：1 = 只有 <id>.mp3；n > 1 = <id>_1.mp3 … <id>_n.mp3 */
  variants: number;
  /** 0~1，同一分类里的相对音量 */
  volume: number;
  loop?: boolean;
  /** 同一条音效两次播放的最短间隔（毫秒），防止一回合里叠成一片 */
  cooldownMs?: number;
  ready: boolean;
}

const music = (id: string, label: string, brief: string): SoundCue => ({ id, bus: "music", label, brief, variants: 1, volume: 0.7, loop: true, ready: true });
const sting = (id: string, label: string, brief: string): SoundCue => ({ id, bus: "music", label, brief, variants: 1, volume: 0.85, ready: true });
const sfx = (id: string, label: string, brief: string, variants = 3, volume = 0.8, cooldownMs = 60): SoundCue => ({ id, bus: "sfx", label, brief, variants, volume, cooldownMs, ready: true });
const ui = (id: string, label: string, brief: string, volume = 0.6): SoundCue => ({ id, bus: "ui", label, brief, variants: 1, volume, cooldownMs: 40, ready: true });

export const SOUND_CUES: SoundCue[] = [
  // ── 音乐：循环曲 ──
  music("music_title", "主菜单", "庄严的军乐开场：铜管主旋律、军鼓、低音弦乐，带废土的苍凉感；2~3 分钟可无缝循环"),
  music("music_hall", "选关·404避难所 / 新联盟", "运筹帷幄的战略地图音乐：中速、弦乐和定音鼓铺底，不抢注意力；2~3 分钟循环"),
  music("music_hall_legion", "选关·威兰特军团", "铁幕重装的帝国军团：低音弦乐附点进行曲、军鼓滚奏、低音铜管和男声合唱，后段转悲壮；2~3 分钟循环"),
  music("music_hall_tech", "选关·企业 / 南群岛 / 学院", "科技与海空：钢琴和钢片琴的分解和弦像数据流，长笛旋律、圆号开阔的海空主题；2 分钟循环"),
  music("music_hall_adversaries", "选关·旧废土 / 火炬 / 启蒙会", "反派那一边：低音长音、祭祀般的通鼓、男声齐唱诵经式旋律、阴沉的低音铜管；2 分钟循环"),
  music("music_hq", "司令部 / 战役科技", "总参谋部作战室的紧张壮烈感：低音弦乐和钢琴持续脉动、定音鼓心跳、电报般的轻军鼓，圆号和小号吹悲壮的主题；2 分钟循环"),
  // 战斗：按关卡的地形和主题挑一首（src/audio/battleMusic.ts）
  music("music_battle_plains", "战斗·荒原 / 平原", "进军感的中速战斗曲：军鼓行进节奏、小号号角短句、圆号应答；3 分钟循环"),
  music("music_battle_grassland", "战斗·草地 / 林地", "绿野林地里的运动战：弦乐跳弓往前跑、通鼓像林间脚步，长笛双簧管民谣味旋律、圆号昂扬主题；2.5 分钟循环"),
  music("music_battle_snow", "战斗·雪原", "冰天雪地里的苦战：高音震音和钢片琴像飘雪，低音弦乐 3+3+2 沉重推进，圆号苍凉旋律；2.5 分钟循环"),
  music("music_battle_desert", "战斗·沙漠 / 戈壁", "带半音装饰的沙漠音型、手鼓似的通鼓，双簧管英国管弯绕的旋律，铜管宽阔的沙丘主题；2.5 分钟循环"),
  music("music_battle_ocean", "战斗·海洋 / 海岛", "海浪般起伏的钢琴和弦乐分解和弦，定音鼓和镲的浪涌，圆号宽阔的海上主题；3 分钟循环"),
  music("music_battle_ruins", "战斗·废墟城市", "低音弦乐 3+3+2 推进、合成贝斯和通鼓点缀（废土科技感）；3 分钟循环"),
  music("music_battle_mountain", "战斗·山地 / 坑道", "沉稳的阵地战：大鼓定音鼓压强拍、低音铜管众赞歌；3 分钟循环"),
  music("music_battle_fog", "战斗·菌雾 / 红雾", "看不清的地方有东西在动：弦乐拨奏像钟、大鼓像心跳，小二度音团渐强，长号阴沉主题；2.5 分钟循环"),
  music("music_battle_sky", "战斗·太空 / 高空舰船", "钢琴和钢片琴机械的循环像仪表和星光，小提琴高处长音，圆号开阔的星空主题；2.5 分钟循环"),
  music("music_battle_tense_1", "战斗·危急一", "快节奏、急促的打击乐和不和谐铜管：关键据点被围、回合快用完时播放；2 分钟循环"),
  music("music_battle_tense_2", "战斗·危急二", "同上第二首；2 分钟循环"),
  // ── 音乐：短乐句 ──
  sting("sting_victory", "胜利号角", "胜利凯歌：铜管齐奏 + 军鼓收尾，6~10 秒，不循环"),
  sting("sting_defeat", "战败", "低沉悲壮的弦乐下行 + 远处的鼓声，6~10 秒，不循环"),
  sting("sting_objective", "目标达成", "短促上扬的铜管乐句，2 秒"),
  sting("sting_event", "剧情突发", "战斗中剧情事件（敌军增援、炮击、倒戈等）弹出时的提醒：小号军号式的短号音，不刺耳，2 秒"),

  // ── 开火：按兵种武器分类 ──
  sfx("fire_rifle", "步枪连射", "步兵班齐射：几支步枪错开开火，左右分开，带户外余响，1.5 秒"),
  sfx("fire_heavy_gun", "重机枪 / 加特林", "重机枪长连发（外骨骼、动力装甲），自带尾音，1.8 秒"),
  sfx("fire_creature", "变种生物扑咬", "变种生物扑咬：兽吼 + 扑上去的重击（兽声，不是人声），1.1 秒"),
  sfx("fire_autocannon", "车载机炮", "车载机炮：粗重的嗵嗵连发 + 炮口低频，1.6 秒"),
  sfx("fire_tank_cannon", "坦克主炮", "坦克主炮的炮口巨响 + 回声，2 秒"),
  sfx("fire_railgun", "电磁炮 / 能量武器", "电磁炮 / 能量武器：蓄能 + 尖锐放电，1.6 秒"),
  sfx("fire_mortar", "迫击炮", "迫击炮出膛的闷响 + 炮弹飞走的呼啸，1.4 秒"),
  sfx("fire_howitzer", "榴弹炮 / 重炮", "榴弹炮开炮的轰鸣，远处回声，2.3 秒"),
  sfx("fire_rocket", "火箭 / 导弹", "火箭弹或导弹点火的爆音 + 喷气呼啸飞走，1.3 秒"),
  sfx("fire_flak", "高射炮", "高射炮沉重的连发 + 空中炸开的一串炮弹，1.8 秒"),
  sfx("fire_aircraft", "战机扫射 / 投弹", "战机俯冲掠过 + 机枪扫射或炸弹落下爆炸，2.2 秒"),
  sfx("fire_naval", "舰炮", "舰炮齐射，低沉厚重带海面回声，2.8 秒"),
  sfx("fire_drone", "无人机群", "无人机群一阵呼啸掠过 + 细碎的射击声，1 秒"),
  sfx("fire_flame", "喷火 / 燃烧弹", "喷火器高压喷射的呼呼声 + 火焰轰鸣和噼啪，1.4 秒"),
  sfx("fire_torpedo", "鱼雷", "鱼雷出管的噗声 + 入水 + 水下推进的低鸣，1.6 秒"),
  // ── 命中、阵亡 ──
  sfx("hit_soft", "命中步兵 / 生物", "子弹打进土里、石头上的噗噗声，0.6 秒", 3, 0.6),
  sfx("hit_armor", "命中装甲", "炮弹打在钢板上的金属撞击 + 碎片，1 秒", 3, 0.7),
  sfx("destroy_infantry", "步兵部队被歼灭", "最后一小阵枪声，然后枪和装备落地（不用惨叫），1.3 秒", 2),
  sfx("destroy_vehicle", "车辆被击毁", "车辆殉爆 + 金属碎片和碎石落地，2.4 秒", 3, 0.9),
  sfx("destroy_aircraft", "飞机被击落", "引擎尖啸着往下掉 + 远处一声爆炸，2.6 秒", 2, 0.9),
  sfx("destroy_ship", "舰船被击沉", "沉闷的爆炸 + 船体断裂的金属呻吟 + 大片进水，3 秒", 2, 0.9),
  sfx("destroy_creature", "变种巨兽倒下", "巨兽哀嚎 + 沉重的身躯砸在地上（兽声，不是人声），2.4 秒", 2, 0.9),
  // ── 移动 ──
  sfx("move_foot", "步兵行进", "一队士兵跑动：军靴脚步错开 + 枪和装具碰撞，1.1 秒", 2, 0.5, 150),
  sfx("move_creature", "变种生物移动", "沉重的利爪踩地 + 喘息，1.2 秒", 2, 0.5, 150),
  sfx("move_wheels", "轮式车辆", "柴油卡车加速开过，1.4 秒", 2, 0.5, 150),
  sfx("move_tracks", "履带车辆", "坦克加油门、履带咔嗒碾过，1.5 秒", 2, 0.55, 150),
  sfx("move_air", "飞机飞过", "飞机掠过：螺旋桨（第 1 版）/ 喷气战斗机（第 2 版），1.7 秒", 2, 0.5, 150),
  sfx("move_ship", "舰船航行", "柴油机舱的低沉轰鸣 + 船头破浪的水声，1.4 秒", 2, 0.5, 150),
  // ── 选中部队（玩家点中自己的部队时，按兵种） ──
  sfx("select_infantry", "选中步兵", "拉枪栓 + 装具轻响，0.8 秒", 2, 0.5, 120),
  sfx("select_armor", "选中装甲 / 车辆", "坦克引擎启动轰一脚油门 / 舱盖的金属声 + 引擎，0.9 秒", 2, 0.5, 120),
  sfx("select_air", "选中空军", "螺旋桨发动机轰一下 / 喷气机的呼啸，0.8 秒", 2, 0.5, 120),
  sfx("select_naval", "选中海军", "短促低沉的汽笛 + 水声，0.9 秒", 2, 0.5, 120),
  sfx("select_creature", "选中变种生物", "一声低沉的兽吼（不是人声），0.8 秒", 2, 0.5, 120),
  // ── 战场事件 ──
  sfx("capture_city", "占领据点", "旗子一抖 + 旗杆插进地里 + 小号三个音冲上去，1.6 秒", 1, 0.8, 300),
  sfx("city_lost", "据点失守", "远处拉响的警报 + 低沉的铜管往下滑，1.8 秒", 1, 0.8, 300),
  sfx("recruit_unit", "招募部队", "一排军靴同时落地站定 + 枪托一碰，0.7 秒", 1),
  sfx("deploy_elite", "部署特种兵", "空投呼啸落地的重击 + 装甲扣合的金属声，1.5 秒", 1),
  sfx("respawn_unit", "部队复活归队", "军鼓滚奏推到重音 + 冲锋枪拉栓上膛，1.3 秒", 1),
  sfx("reinforcement", "剧情援军到场", "远处的召集号 + 车队驶近，2 秒", 1),
  sfx("assign_general", "委派将领", "脚跟并拢的一声 + 徽章扣上，0.8 秒", 1),
  sfx("build_structure", "修筑工事", "铁锹铲进碎石 + 锤子敲钉、敲钢板，1.3 秒", 1),
  sfx("demolish_structure", "拆除工事", "爆破的闷响 + 墙体塌下来的碎石，1.7 秒", 1),
  sfx("city_upgrade", "城市升级", "电锤、气锤干活 + 完工的钟声，1.9 秒", 1),
  sfx("research_done", "科技研究完成", "电脑数据流的咔咔声 + 一串清亮的提示音，1.4 秒", 1),
  sfx("bombard", "剧情炮击 / 空袭", "炮弹呼啸落下，成片地炸开（左右远近都有），3 秒", 2, 0.95, 400),
  sfx("radio_blip", "无线电对话弹出", "对讲机按键的哔声 + 一下电流噪音（不念台词），0.5 秒", 1, 0.5, 200),
  sfx("turn_player", "我方回合开始", "军鼓一记 + 小号上行五度，1.3 秒", 1, 0.7, 500),
  sfx("turn_enemy", "敌方回合开始", "低沉的战鼓两下，1.6 秒", 1, 0.6, 500),

  // ── 界面 ──
  ui("ui_click", "按钮点击", "清脆的金属开关声，0.1 秒"),
  ui("ui_confirm", "确认 / 出征", "厚重的确认音，像按下电台按钮，0.3 秒", 0.7),
  ui("ui_back", "返回 / 关闭", "轻一点的反向开关声，0.15 秒"),
  ui("ui_error", "不能这么做", "短促的低音蜂鸣，0.25 秒"),
  ui("ui_panel", "打开面板", "纸张或终端界面展开，0.3 秒", 0.5),
  ui("ui_merit", "获得军功 / 晋升", "勋章落下的金属叮当 + 短号，1 秒", 0.8),
];

export const SOUND_BY_ID: Record<string, SoundCue> = Object.fromEntries(SOUND_CUES.map((c) => [c.id, c]));

const FOLDER: Record<SoundBus, string> = { music: "music", sfx: "sfx", ui: "ui" };

/** 这一条的全部文件路径（相对 public） */
export function soundFiles(cue: SoundCue): string[] {
  const base = `./assets/audio/${FOLDER[cue.bus]}/${cue.id}`;
  return cue.variants <= 1 ? [`${base}.mp3`] : Array.from({ length: cue.variants }, (_, i) => `${base}_${i + 1}.mp3`);
}

/** 战役大厅选关时按阵营线放的音乐；司令部、战役科技两页放 music_hq */
export const HALL_MUSIC: Record<CampaignLineId, string> = {
  alliance: "music_hall",
  legion: "music_hall_legion",
  tech_navy: "music_hall_tech",
  adversaries: "music_hall_adversaries",
};

/** 大厅里该放哪首：选关页跟着阵营线，其余（司令部、战役科技）放司令部音乐 */
export function hallMusic(tab: "campaigns" | "hq" | "tech", lineId: CampaignLineId): string {
  return tab === "campaigns" ? HALL_MUSIC[lineId] : "music_hq";
}


import type { ScenarioDef } from "../../engine/types";

/**
 * 每关的剧情主将（设定：docs/systems_allies_generals.md 第二、六节）：本关对白最多、剧情事件要他出场的将领，
 * 一直带着开局那支部队，不能换下；楚光多为后方无线电喊话，除第 1 关外不锁。
 * 本局同时带兵的将领上限另见 engine/deployment.ts 的 generalCap 和 difficultyTuning.ts 的 STAGE_GENERAL_CAPS。
 */
export const STAGE_DEPLOYMENT: Record<string, NonNullable<ScenarioDef["deployment"]>> = {
  // 北门首战：楚光亲自带四名贡献最高的玩家从西门包抄，锁；牛马小队那时在城里打猎，不在剧情里
  "all-211-northgate": { lockedGeneralIds: ["chuguang"] },
  // 夜袭：白天是牛马小队的伏击，方长喊“开团”，锁；楚光午夜一锤击杀猹，锁；老白、夜十、狂风、垃圾君任选
  "all-211-nightraid": { lockedGeneralIds: ["fangchang", "chuguang"] },
  "all-01-wetland-211": { lockedGeneralIds: ["chuguang"] },
  "all-02-bette-211": { lockedGeneralIds: ["bianyuan"] },
  // 76号街遭遇战：边缘划水的小队被伏击，他带队，锁；牛马小队、蚊子、楚光任选
  "all-211-street76": { lockedGeneralIds: ["bianyuan"] },
  // 只做第 153 章东面侧翼一张图：楚光亲自带居民绕进战场，锁；其余跟来的老玩家任选
  "all-211-yumu": { lockedGeneralIds: ["chuguang"] },
  // 花园街红名悬赏：方长喊“狩猎要开始了”，带牛马小队摸狙击手，锁；车厢里的蚊子、鼹鼠和后登场的楚光任选
  "all-211-gardenstreet": { lockedGeneralIds: ["fangchang"] },
  "all-03-brokensword-211": { lockedGeneralIds: ["laobai"] },
  // 只做第 206 章冬柳营地一张图：方长带小队打头阵，锁；扳手、泉水随援军到场
  "all-211-winterwillow": { lockedGeneralIds: ["fangchang"] },
  // 电池厂只有边缘划水的两支小队和警卫吕北：带队的边缘划水必上
  "all-211-battery": { lockedGeneralIds: ["bianyuan"] },
  // 除夕夜袭长久农庄：扳手带警卫死守宿舍楼，必上；泉水、战地佬、蚊子、边缘划水、楚光随剧情到场，任选
  "all-211-newyear": { lockedGeneralIds: ["banshou"] },
  "all-212-hive": { lockedGeneralIds: ["laobai"] },
  // 丛林激战：两支兵团的首战，午夜杀鸡（丛林兵团）和老白（燃烧兵团）各带一队，锁；方长、狂风、垃圾君、夜十任选
  "all-212-jungle": { lockedGeneralIds: ["shaji", "laobai"] },
  // 燃料棒护送：老白喊“准备战斗”、绕去端迫击炮，锁；方长、夜十、狂风任选
  "all-212-fuelrod": { lockedGeneralIds: ["laobai"] },
  // 狼骑兵夜袭：死亡兵团十七名骑兵都是没留名字的玩家；泉水在楼顶看着，不上场
  "all-212-wolfriders": { lockedGeneralIds: [] },
  // G53 佯攻：冲锋的都是风暴兵团的萌新；我最黑、泉水不上前线，战地佬在对面当百夫长
  "all-212-g53feint": { lockedGeneralIds: [] },
  // 虎鲸迫降：老白下令守坠机点、带一二组迎击，锁；狂风、夜十任选；落羽躲在芦苇荡里，拿下山坡才现身
  "all-212-orcacrash": { lockedGeneralIds: ["laobai"] },
  // 巨石城起义：夜十一开始就在城里，锁；老白、狂风第三回合从官网回来，任选
  "all-212-uprising": { lockedGeneralIds: ["yeshi"] },
  // 信仰之战：垃圾君守尘埃镇；燃烧兵团先遣队第二回合赶到
  "all-213-dusttown": { lockedGeneralIds: ["lajijun"] },
  // 黑夜中的混战：夜十在楼顶压制机枪，随后被盯上、从楼里杀出来
  "all-213-champion": { lockedGeneralIds: ["yeshi"] },
  // 林间血战：垃圾君和午夜杀鸡带着二十三个人断后，两人都锁
  "all-213-rearguard": { lockedGeneralIds: ["lajijun", "shaji"] },
  // 希望镇遇袭：落羽开着 W-2 锁（老白第 2 回合才赶到，锁不了开局部队）
  "all-213-hopetown": { lockedGeneralIds: ["luoyu"] },
  // 火炬的裁判庭：方长在主楼、夜十在别馆，两人都锁
  "all-213-tribunal": { lockedGeneralIds: ["fangchang", "yeshi"] },
  // 起雾了：午夜杀鸡带丛林兵团出场，锁
  "all-213-fog": { lockedGeneralIds: ["shaji"] },
  // 冠军研究所攻坚：鼹鼠开路、杀鸡杀进走廊、伊蕾娜装炸药，都锁
  "all-213-institute": { lockedGeneralIds: ["moles", "shaji", "irena"] },
  // 浪潮再临·保镖电台：泉水守06号防区，锁
  "all-213-wave": { lockedGeneralIds: ["quanshui"] },
  // 浪潮再临·巨壁下的惩戒营：开局只有惩戒营，鼹鼠随骷髅兵团到场，不锁
  "all-213-wall": { lockedGeneralIds: [] },
  // 浪潮再临·北二环：边缘划水带死亡兵团开路，锁；鼹鼠、伊蕾娜随骷髅兵团到场
  "all-213-hell": { lockedGeneralIds: ["bianyuan"] },
  // 金加仑港保卫战：方长坐镇港口指挥，锁定
  "all-213-graywolf": { lockedGeneralIds: ["fangchang"] },
  "tn-01-pioneer-211": { lockedGeneralIds: ["luyang"] },
  // 黑石部落之战：队长云松和精确射手苏明都是将领，任选委派（第26突击队的十台动力装甲、三十套外骨骼不对应具体的人）
  "tn-212-blackstone": { lockedGeneralIds: [] },
  // 断刃山：师长林尚文、参谋长云松在山下的指挥部，佣兵冲山，不锁
  "tn-04-brokenblade-213": { lockedGeneralIds: [] },
  // 沙洲海战：章若文在礁石号的舰桥上，锁
  "tn-05-shazhou-213": { lockedGeneralIds: ["zhangruowen"] },
  // 赛里克岛海战：李明辉就在鱼叉号的舰桥上，锁
  "tn-214-serik": { lockedGeneralIds: ["liminghui"] },
  "tn-07-yongye-214": { lockedGeneralIds: [] },
  "tn-08-177th-215": { lockedGeneralIds: [] },
  "leg-01-ironheart-212": { lockedGeneralIds: ["kewei"] },
  "leg-02-wanderer-212": { lockedGeneralIds: ["stan"] },
  "leg-03-hill330-212": { lockedGeneralIds: ["ximengde"] },
  // 利乌姆在“忠诚号”的舰桥上，不下山带兵
  "leg-04-blackcloud-213": { lockedGeneralIds: [] },
  "leg-05-cave-213": { lockedGeneralIds: ["modelin"] },
  // 天堂之战：这一章军团一方没有具名人物，利乌姆只在开场旁白里
  "leg-213-heaven": { lockedGeneralIds: [] },
  "leg-06-guangtian-213": { lockedGeneralIds: ["kewei"] },
  // 苏拉克：罗斯带第171千人队打头（坐在第一辆坦克上），锁；万夫长奥莱特在后方，任选；麦克伦只在指挥部里说话，不带兵
  "leg-214-sulak": { lockedGeneralIds: ["luosi"] },
  // 日出湖：号角号艇长（约翰）在飞艇上，锁；瑞恩坐镇十数公里外的指挥车，任选
  "leg-214-sunrise": { lockedGeneralIds: ["yuehan"] },
  // 阿卡勒：鲍德温在指挥车里、托兰带“火弩”炮群，两人都锁
  "leg-214-akale": { lockedGeneralIds: ["baodewen", "tuolan"] },
  // 天都：瑞恩坐在指挥车里撤退，锁；号角号舰长约翰随飞艇坠落、坐逃生舱走了，不上图
  "leg-214-tiandu": { lockedGeneralIds: ["ruien"] },
  // 拉文卡：卢比斯带亲卫队守着工业枢纽的指挥所，锁
  "leg-07-ravinka-214": { lockedGeneralIds: ["lubisi"] },
  "leg-08-117th-214": { lockedGeneralIds: [] },
  "leg-09-batoya-215": { lockedGeneralIds: [] },
  // 世界之塔：鲍德温在指挥车里，锁；方长、老白、落羽是联盟的人，只在频道里说话，不带兵
  "leg-215-worldtower": { lockedGeneralIds: ["baodewen"] },
  // 一支十人队的突袭：十夫长獾亲自带队，锁
  "adv-01-bloodhand-211": { lockedGeneralIds: ["huan"] },
  "adv-02-wetland-211": { lockedGeneralIds: ["xiong"] },
  // 中洲：百夫长卡守在基地里，锁
  "adv-211-zhongzhou": { lockedGeneralIds: ["ka"] },
  "adv-03-blacksnake-212": { lockedGeneralIds: ["heishe", "wedes"] },
  "adv-04-gangya-212": { lockedGeneralIds: [] },
  // 青石县：狮牙守百货中心，锁；参谋伯尼任选；铁牙随西洲援军到场（剧情事件带兵），开局不在场
  "adv-212-qingshi": { lockedGeneralIds: ["shiya"] },
  // 松林峪南坡：熊牙在北坡上督战，锁；参谋图门任选
  "adv-212-southslope": { lockedGeneralIds: ["xiongya"] },
  // 天罗地网：军师迪隆在金牙的本帐里出主意，任选；乌伦是火炬的将领，他的外骨骼小队这一关记在牙氏族名下，不由他带
  "adv-212-dragnet": { lockedGeneralIds: [] },
  // 松林峪坦克突击：迪隆、熊牙任选
  "adv-05-songlin-212": { lockedGeneralIds: [] },
  "adv-06-westzhou-212": { lockedGeneralIds: ["jinya"] },
  // 归墟是远程操控的身体，躺在营地的病床上，不上战场；庄岚带着 X-13 的数据中途出来（剧情事件带兵），开局不在场，不锁；引路人不是将领
  "adv-212-guixu": { lockedGeneralIds: [] },
  // 尘埃镇追击：欧格坐着敞篷越野车带五支百人队北上，锁
  "adv-07-ouge-213": { lockedGeneralIds: ["ouge"] },
  "adv-08-delu-213": { lockedGeneralIds: ["delu"] },
  "adv-213-gaen": { lockedGeneralIds: ["jiaen"] },
  // 冠军研究所：霍格守在地下动力室门口，锁
  "adv-213-hoge": { lockedGeneralIds: ["huoge"] },
  // 府山：千夫长格瑞带人下山，锁；兽王只在幕后
  "adv-213-fushan": { lockedGeneralIds: ["gerui"] },
  "adv-213-brokenblade": { lockedGeneralIds: ["oulong"] },
  "adv-09-bloodpeak-213": { lockedGeneralIds: ["suoduo"] },
  "adv-10-weifu-213": { lockedGeneralIds: ["shouwang"] },
  // 圣光骑士团团长原著没写名字，不是将领；炎洞氏族是友军，博鲁多不归玩家带
  "adv-213-holylight": { lockedGeneralIds: [] },
  // 罗松山：巴斯金带铁锋骑士团，锁；人皇是全息投影，不上地图，不是将领
  "adv-213-luosong": { lockedGeneralIds: ["basijin"] },
  "adv-11-vault13-215": { lockedGeneralIds: ["tianhong", "morton"] },
  // 天虹和莫尔顿的地表躯壳已经毁了，空间站上没有能带兵的天人将领
  "adv-12-station-215": { lockedGeneralIds: [] },
  // 青石县：鼹鼠的骷髅兵团打头阵砸印刷厂，锁；丛林、风暴、燃烧兵团随剧情到场，任选
  "all-212-qingshi": { lockedGeneralIds: ["moles"] },
  // 松林峪南坡阻击：燃烧兵团的兵团长老白带队，锁；方长、夜十、狂风、垃圾君和跟来的蚊子任选
  "all-212-southslope": { lockedGeneralIds: ["laobai"] },
  // 勇士行动：燃烧兵团空降西洲，兵团长老白锁；夜十、方长、狂风任选（垃圾君太胖，飞机坐不下）
  "all-212-warrior": { lockedGeneralIds: ["laobai"] },
  // 电视台的弹药库：还是敌后的燃烧兵团，兵团长老白锁；夜十、方长、狂风任选
  "all-212-switchblade": { lockedGeneralIds: ["laobai"] },
  "all-212-songlinyu": { lockedGeneralIds: ["bianyuan"] },
  "all-04-springthunder-212": { lockedGeneralIds: ["bianyuan"] },
  // 五环线遭遇战：护送商队的是尾巴和斯斯，锁；夜十第 1 回合上写字楼，老白、方长第 5 回合赶到，任选
  "all-212-fifthring": { lockedGeneralIds: ["weiba", "sisi"] },
  "all-05-redriver-212": { lockedGeneralIds: ["bianyuan", "moles"] },
  "all-06-65street-212": { lockedGeneralIds: ["quanshui"] },
  "all-07-westzhou-212": { lockedGeneralIds: ["laobai"] },
  // 79 号避难所开荒：斯斯带白熊骑士团先进去，锁（她读到日志后被锁在办公室里，中途离场）；尾巴开局在场、边缘划水第 3 回合带死亡兵团赶到，任选
  "all-212-vault79": { lockedGeneralIds: ["sisi"] },
  // 雾中血战：赴约的是尾巴和芝麻糊，尾巴锁；边缘划水带死亡兵团、斯斯带重骑枪第 2 回合到场，任选
  "all-212-yongshi": { lockedGeneralIds: ["weiba"] },
  "all-08-ironheart-212": { lockedGeneralIds: ["quanshui"] },
  "all-09-530base-212": { lockedGeneralIds: ["bianyuan"] },
  // 丰饶之都：开局河堤上只有雄狮王国的守军，没有联盟将领；亚德的坦克由友军 AI 带；楚光随钢铁之心号反击时才到，不锁
  "all-212-harvest": { lockedGeneralIds: [] },
  // 徘徊者：骷髅兵团的装甲矛头，指挥官鼹鼠锁；这一路上没有别的将领
  "all-212-wanderer": { lockedGeneralIds: ["moles"] },
  "all-10-lostvalley-212": { lockedGeneralIds: ["sisi", "moles"] },
  // G40 闪电突破：鼹鼠带骷髅兵团打头，锁；楚光在钢铁之心号上；蚊子第 3 回合带 W-2 从钢铁之心号起飞
  "all-212-g40blitz": { lockedGeneralIds: ["moles"] },
  "all-11-g40line-212": { lockedGeneralIds: ["moles", "bianyuan"] },
  "all-12-honeybadger-212": { lockedGeneralIds: ["moles"] },
  "all-13-griffin-212": { lockedGeneralIds: ["kuangfeng"] },
  "all-14-boulder-212": { lockedGeneralIds: ["banshou"] },
  // 鼹鼠第 600 章随装甲车队第 2 回合进城（剧情事件带兵），开局不在场，所以只锁杀鸡
  "all-15-jinhe-213": { lockedGeneralIds: ["shaji"] },
  // 老白第 608 章随蝰蛇在第 5 回合回舰（剧情事件带兵），开局不在甲板，所以只锁楚光
  "all-16-singularity-213": { lockedGeneralIds: ["chuguang"] },
  // 只做金加仑港港区一张图（696~699）：在场带兵的联盟将领只有老白和方长，两人都锁
  "all-17-goldgallon-213": { lockedGeneralIds: ["laobai", "fangchang"] },
  // 府山：边缘划水带死亡兵团五百骑打头阵、挑死格瑞，锁；垃圾君开场就被 902 毫米炮弹卷进去了，不上场
  "all-213-fushan": { lockedGeneralIds: ["bianyuan"] },
  "all-213-weifu": { lockedGeneralIds: ["chuguang"] },
  "all-213-northisland": { lockedGeneralIds: ["laobai"] },
  // 只做断刃山一张图：边缘划水在府山首战带兵，到断刃山时在后方观战协调，所以只锁泉水
  "all-18-tenpeaks-213": { lockedGeneralIds: ["quanshui"] },
  // 只做血山一张图：边缘划水亲自带死亡兵团进山；卫府那边的泉水、楚光只在对白里
  "all-19-bloodpeak-213": { lockedGeneralIds: ["bianyuan"] },
  // 只做沙洲岛一张图（761~763）：老白、方长两个连开局已上岸，两人都锁；杀鸡随帝王蟹登舰后上岸，不锁
  "all-20-shazhou-213": { lockedGeneralIds: ["laobai", "fangchang"] },
  // 只做死亡海岸抢滩到 182 号一张图（786~789）：老白带首波上滩，锁；方长等码头搭好才带奇美拉上岸，不锁
  "all-21-deathcoast-213": { lockedGeneralIds: ["laobai"] },
  // 只做第 861 章林田缓坡一张图：鼹鼠开局带三号坦克营、伊蕾娜带四营，两人都锁（鼹鼠第 2 回合座车中弹）；落羽的雷霆是剧情空中支援，不锁
  "all-22-leedsbour-214": { lockedGeneralIds: ["moles", "irena"] },
  // 只做阿卡勒首次会战一张图（867~869）：边缘划水在东岸带死亡兵团、老白在西南带燃烧绕后，两人都锁；方长跟着老白，不锁
  "all-23-boarcounter-214": { lockedGeneralIds: ["bianyuan", "laobai"] },
  // 只做第 944 章拉文卡反斜面碉堡突破一张图：鼹鼠站在坦克炮塔上指挥总攻，锁；伊蕾娜带步兵在场，不锁；蚊子只在天上喊话
  "all-24-northwind-214": { lockedGeneralIds: ["moles"] },
  // 只做第 964~966 章亚文特南入口突破一张图：边缘划水带死亡兵团跟沙袋冲南入口、鼹鼠带坦克从缺口突击，两人都锁；伊蕾娜在步兵里，不锁；老白在塔里，不上图
  "all-25-avent-214": { lockedGeneralIds: ["bianyuan", "moles"] },
  // 只做第 1047~1048 章 13 号避难所地表三道防线一张图：鼹鼠在奇美拉里带骷髅兵团从北面打、边缘划水骑死亡之爪从南面打，两人都锁；塔兰带沙漠兵团在场，不锁
  "all-26-vault13-215": { lockedGeneralIds: ["moles", "bianyuan"] },
  // 只做第 1050 章拉格朗日空间站主控机房一张图：老白从上层熔穿机房、方长在正面牵制，两人都锁；狂风的分队第二回合赶到，不锁。夜十、楚光不在现场
  "all-27-paradise-215": { lockedGeneralIds: ["laobai", "fangchang"] },
};

/** 这一关的锁定主将（主线、支线都按关卡 id 查） */
export function deploymentEntry(s: Pick<ScenarioDef, "id">) {
  return STAGE_DEPLOYMENT[s.id];
}

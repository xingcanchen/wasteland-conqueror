import { CAMPAIGN_TECHS } from "../../data/campaignTech";
import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { env } from "node:process";
import { CAMPAIGN_SCENARIOS } from "../../data/scenarios";
import { GENERAL_DEFS, UNIT_DEFS } from "../../data/roster";
import { applyDifficulty, DIFFICULTIES, DIFFICULTY_ORDER } from "../difficulty";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../gameState";
import { stepSingleAllyAi, stepSingleEnemyAi } from "../ai";
import { runAutoPlayerTurn, seededRandom } from "./autoPlayer";
import type { HqProgression } from "../types";
import { FREE_RECRUITS_AFTER_STAGE, STARTING_RECRUITS } from "../progression";

// SIM_STAGES=10,11 或 SIM_STAGES=all-211-yumu 只跑指定关卡（序号或关卡 id）、结果只打印不写报告，供逐关调平衡；不设时跑全部关卡并重写 docs/difficulty_sim.md。
const ONLY = (env.SIM_STAGES ?? "").split(",").map(x => x.trim()).filter(Boolean);
// 调参用：SIM_TUNE='{"veteran":{"enemyHpMult":1.5}}' 临时覆盖难度倍率（只在模拟里）
if (env.SIM_TUNE) for (const [k, v] of Object.entries(JSON.parse(env.SIM_TUNE) as Record<string, object>)) Object.assign(DIFFICULTIES[k as keyof typeof DIFFICULTIES], v);
// 调参用：SIM_MULTS='{"关卡id":{"veteran":{"hp":1,"damage":1}}}' 临时覆盖单关的难度微调（只在模拟里）
if (env.SIM_MULTS) for (const [id, m] of Object.entries(JSON.parse(env.SIM_MULTS) as Record<string, object>)) {
  const s = CAMPAIGN_SCENARIOS.find(x => x.id === id);
  if (s) s.difficultyMults = { ...s.difficultyMults, ...m };
}
// 调参用：SIM_LEVELS=1 只跑默认进度
const LEVELS = (env.SIM_LEVELS ?? "").split(",").map(Number).filter(Boolean);
const DIFFS = (env.SIM_DIFFS ?? "").split(",").map(x => x.trim()).filter(Boolean);
// 调参用：SIM_SEEDS=24 每档多跑几局（默认 8 局，抽样波动大约 ±17%）
const SEEDS = Number(env.SIM_SEEDS) || 8;
// 报告里的关卡编号：主线就是序号；阵营线和主线重号，加上线号（军团 1xx、外传 2xx、狂潮 3xx）
const LINE_BASE: Record<string, number> = { alliance: 0, legion: 100, tech_navy: 200, adversaries: 300 };
const stageNo = (s: { order: number; campaignLine?: string }) => LINE_BASE[s.campaignLine ?? "alliance"] + s.order;
const SCENARIOS = ONLY.length ? CAMPAIGN_SCENARIOS.filter(s => ONLY.includes(s.id) || ONLY.includes(String(stageNo(s)))) : CAMPAIGN_SCENARIOS;

it("writes the reproducible difficulty report", async () => {
  const lines = ["# 难度强度模拟", "", `命令：\`npm run sim:difficulty\`。${SCENARIOS.length} 关 × 3 档 × 2 种进度 × 8 种子（1–8），共 ${SCENARIOS.length * 48} 场。`, "",
    "口径：默认不带局外科技；养成所有前置已满足的局外科技升至1级。胜率含所有结束原因；平均回合含胜负，超时结束计 maxTurns+1。损失为每次合法操作/回合切换前后消失的我方单位，复活后再次阵亡另计；将领同理。投降离场不计。双方均走正式引擎；仅机器人同分选择有种子随机。", "",
    "默认为所有将领/特种兵 1 级；养成为全部 3 级（军衔、技能等级、特种兵等级）。没有出征选将：剧情将领开局都带着自己的部队，机器人再把本关剧情将领和打到这关时已入伍的将领委派给空闲部队，直到本局将领上限（锁定的剧情主将不占名额）。机器人推进必要占领/歼灭目标、优先击杀、残血规避威胁、招募 unlockedUnitIds 普通兵、复活、委派可用将领并研究科技。不会部署额外精英、建补给站、预判剧情炮击、跨多回合绕路或协调防守，不能代表人类最优打法。", "",
    "第 6 关无敌方据点，依任务约束只用剧情刷怪；其余各关有敌方生产。", "",
    "|关卡|难度|进度|胜率|平均结束回合|平均我方损失|平均阵亡将领|", "|---|---|---|---:|---:|---:|---:|"];
  const totals = new Map<string, number[]>();
  const endings = new Map<string, Record<string, number>>();
  for (const scenario of SCENARIOS) for (const id of DIFFICULTY_ORDER.filter(d => !DIFFS.length || DIFFS.includes(d))) for (const level of ([1, 3] as const).filter(l => !LEVELS.length || LEVELS.includes(l))) {
    let wins = 0, turns = 0, losses = 0, generals = 0;
    const reasons: Record<string, number> = {};
    for (let seed = 1; seed <= SEEDS; seed++) {
      const hq: HqProgression = { merit: 0, generalRanks: Object.fromEntries(Object.keys(GENERAL_DEFS).map(k => [k, level])),
        eliteLevels: Object.fromEntries(Object.keys(UNIT_DEFS).filter(k => UNIT_DEFS[k].isElite).map(k => [k, level])),
        skillLevels: Object.fromEntries(Object.keys(GENERAL_DEFS).map(k => [k, level])),
        recruited: [...STARTING_RECRUITS, ...Object.entries(FREE_RECRUITS_AFTER_STAGE).filter(([stageId]) => {
          // 只算同一条战役线里排在这一关前面的（各条线的关卡序号各自从 1 数起）
          const cleared = CAMPAIGN_SCENARIOS.find(s => s.id === stageId);
          return !!cleared && (cleared.campaignLine ?? "alliance") === (scenario.campaignLine ?? "alliance") && cleared.order < scenario.order;
        }).flatMap(([, ids]) => ids)] };
      hq.techLevels = {};
      if (level === 3) for (let pass = 0; pass < CAMPAIGN_TECHS.length; pass++) for (const t of CAMPAIGN_TECHS) {
        if (t.prerequisites.every(p => (hq.techLevels![p.id] ?? 0) >= p.level)) hq.techLevels[t.id] = 1;
      }
      let state = createInitialGameState(applyDifficulty(scenario, id), hq);
      // 调参用：SIM_GENERAL_CAP=数字 临时改本局将领上限（只在模拟里；0 = 不限）
      if (env.SIM_GENERAL_CAP && state.deployment) state = { ...state, deployment: { ...state.deployment, cap: Number(env.SIM_GENERAL_CAP) || null } };
      const random = seededRandom(seed);
      const countDeaths = (before: GameState, after: GameState) => {
        const surrendered = new Set(after.surrenderedUids);
        for (const u of before.units) if (u.faction === scenario.playerFaction && !after.units.some(v => v.uid === u.uid) && !surrendered.has(u.uid)) {
          losses++; if (u.generalId) generals++;
        }
      };
      while (state.outcome === "ongoing" && state.turn <= scenario.maxTurns) {
        state = runAutoPlayerTurn(state, random, countDeaths);
        // 回合顺序：玩家 → 友军 → 敌军
        for (const stepAi of [stepSingleAllyAi, stepSingleEnemyAi]) if (state.outcome === "ongoing") {
          for (let action = 0, limit = state.units.length * 2 + 100; action < limit; action++) {
            const before = state, step = stepAi(state); state = step.state; countDeaths(before, state);
            if (step.done || state.outcome !== "ongoing") break;
          }
        }
        if (state.outcome === "ongoing") { const before = state; state = advanceTurnAndIncome(state); countDeaths(before, state); }
      }
      if (state.outcome === "victory") wins++;
      turns += state.turn;
      const reason = state.outcomeReason ?? state.outcome;
      reasons[reason] = (reasons[reason] ?? 0) + 1;
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    endings.set(`${stageNo(scenario)}-${id}-${level}`, reasons);
    const k = `${id}-${level}`; totals.set(k, [...(totals.get(k) ?? []), wins / SEEDS]);
    lines.push(`|${stageNo(scenario)} ${scenario.title}|${DIFFICULTIES[id].name}|${level === 1 ? "默认" : "养成"}|${Math.round(wins / SEEDS * 100)}%|${(turns / SEEDS).toFixed(2)}|${(losses / SEEDS).toFixed(2)}|${(generals / SEEDS).toFixed(2)}|`);
    console.info(`stage ${stageNo(scenario)} ${id} Lv${level}: ${wins}/${SEEDS}${ONLY.length ? " " + JSON.stringify(reasons) : ""}`);
  }
  lines.push("", "## 目标与结论", "", "目标按每关默认萌新 ≥75%、老玩家 35–65%、硬核 ≤25%，养成硬核 ≥40% 判断。8 个种子的胜率步长为 12.5%，仅作粗筛。", "");
  for (const [k, rates] of totals) {
    const [id, level] = k.split("-");
    const pass = (r: number) => level === "3" ? id !== "hardcore" || r >= .4 : id === "rookie" ? r >= .75 : id === "veteran" ? r >= .35 && r <= .65 : r <= .25;
    lines.push(`- ${k}：全关平均 ${(rates.reduce((a,b)=>a+b,0)/rates.length*100).toFixed(1)}%${level === "3" && id !== "hardcore" ? "（此组未设目标）" : `，${rates.filter(pass).length}/${rates.length} 关满足目标`}。`);
  }
  const rate = (id: string, level: number, i: number) => totals.get(`${id}-${level}`)?.[i] ?? NaN;
  const issues = (i: number) => {
    const result: string[] = [];
    if (rate("rookie", 1, i) < .75) result.push("萌新默认低于75%");
    if (rate("veteran", 1, i) < .35 || rate("veteran", 1, i) > .65) result.push("老玩家默认不在35–65%");
    if (rate("hardcore", 1, i) > .25) result.push("硬核默认高于25%");
    if (rate("hardcore", 3, i) < .4) result.push("硬核养成低于40%");
    for (const id of DIFFICULTY_ORDER) if (rate(id, 3, i) < rate(id, 1, i))
      result.push(`${DIFFICULTIES[id].name}养成下降${((rate(id, 1, i) - rate(id, 3, i)) * 100).toFixed(1)}个百分点`);
    return result;
  };
  const passed = SCENARIOS.filter((_, i) => !issues(i).length).map(stageNo);
  lines.push("", `全部目标同时满足：${passed.length}/${SCENARIOS.length} 关；关卡：${passed.join("、") || "无"}。养成单调性按 8 个种子的汇总胜率检查，养成后不得低于默认。`,
    "", "|关卡|萌新默认/养成|老玩家默认/养成|硬核默认/养成|验收|", "|---|---|---|---|---|");
  SCENARIOS.forEach((s, i) => {
    const rates = DIFFICULTY_ORDER.map(id => [1, 3].map(l => `${rate(id, l, i) * 100}%`).join(" / "));
    lines.push(`|${stageNo(s)}|${rates.join("|")}|${issues(i).join("；") || "达标"}|`);
  });
  lines.push("", "## 结束原因（本轮自动统计）", "");
  for (const [key, reasons] of endings) lines.push(`- ${key}：${Object.entries(reasons).map(([reason, count]) => `${reason} ×${count}`).join("；")}。`);
  lines.push("", "## 调参记录与结构约束", "",
    "本轮因老玩家/硬核上阵将领名额、免费入伍限制、技能兵种适配及友军AI分工落地，重新调整第1–14关加兵。只改老玩家/硬核difficultyUnits、difficultySpawns及新增部队对应的既有受降名单；硬核继续累加老玩家。另新增“只在老玩家档出现”的部队组veteranOnly（硬核不叠加），用来单独给老玩家加压而不牵动硬核。除第5关红河镇开局战壕（见下）外，全局倍率、剧情与触发、目标、地图、回合上限、萌新、玩家/友军部队、名额、机器人与统计口径均未改。最终表来自不设SIM_STAGES的14×3×2×8=672场正式复测。逐队位置、星级、士气与候选对比另见docs/difficulty_retune_handoff.md。",
    "",
    "第1关撤空两档额外狂徒；第2关将额外卫兵后移至(10,1)、低士气、驻守半径0；第3关从7队减至2辆皮卡，保留(10,4)/(12,5)并限制半径1，撤硬核3队；第4关老玩家7队减至6队，撤硬核狂徒；第5关撤(13,1)皮卡和原硬核3队狂徒，老玩家保留(8,3)迫击炮及(12,1)山后皮卡；第6关四波老玩家爬行者及E4硬核1队保持不变，原方案已达标。",
    "",
    "第7关高士气3星狂徒28队减至24队；第8关老玩家14队减至7队、撤硬核2队开局外骨骼，原剧情反击不变，另加老玩家专属2队（(10,4)蝎式步战车、(5,6)外骨骼步兵）压医院；第9关在(8,6)/(7,5)增加2星灰外套，撤硬核灰外套；第10关额外轻坦换3星步兵，机场增4队步兵并沿用E6受降，撤硬核开局2队及剧情1队；第11关(8,1)/(8,4)灰外套换3星高士气普通四联高炮，E4在(12,3)加1队3星灰外套、半径2，另加老玩家专属3队3星机动克隆兵（(6,2)(5,1)(12,1)）在师部两翼拖慢最后两个剧情目标；第12关在比斯特接近道路与城郊加21队3星高士气普通步兵、沿用E5/E7受降，撤硬核4队开局及1队剧情加兵；第13关撤远端步兵和硬核近卫，将(4,4)一队近卫改为3星高士气、半径0；第14关老玩家增加3队半径1枪手，硬核3队改为(11,7)1队固定枪手。所有加兵均为本关同敌对阵营已出现的普通兵。",
    "",
    "夹击修正后复调：玩家与友军可以互相凑夹击、友军和休眠单位不再挡“还能行动”的判定，第5、10关胜率随之变化。第5关红河镇开局加我方战壕（各档同一地图），(8,4)迫击炮与新增(12,2)狂徒只放老玩家档，硬核改为在北面山后(6,1)(7,1)(10,1)放3辆驻守半径1的皮卡，拖慢夺取主峰而不在开局压垮镇子；第10关老玩家专属加(10,3)3星步兵（随营地一起受降）、(12,3)东线3星步兵与(11,5)征服者五号，硬核加(11,4)征服者五号与(13,4)3星步兵。",
    "",
    "本轮仍未达标：第1关硬核养成12.5%、第14关硬核养成37.5%，低于40%。两关的默认三档都已达标，养成局输在14回合内推进超时：老玩家/硬核名额只有2–3名将领时，机器人大量造民兵而不集中攻城，上阵名额加1也不改善。这是机器人的打法局限，不靠继续减兵解决（减兵会让硬核默认超过25%），留待真人复核。另：第7、12、14关老玩家档敌军总数达36–38队（萌新约12队），因为机器人远强于敌军AI，压到35–65%需要很多兵；真人试玩若觉得兵海过密，应改为提高单队质量、减少数量。",
    "",
    "第2批新增第15、16、18、19关，制作时已按8种子模拟调过各档加兵、敌方补兵上限、回合数与守军配置，这里按同一口径与第1–14关一起正式复测（18×3×2×8=864场），四关全部达标；第1–14关结果与上一轮相同。",
    "",
    "第3批新增第17、20、21关（海战批），制作时同样按8种子调过。第20关的歼灭目标改为连老玩家/硬核多上岸的艇一起算（之前只算基础12艇，多出来的艇没清完也能提前获胜），随后重调加码：老玩家每批多上岸1艇，硬核最后一批多上岸2艇；按同一口径与第1–19关一起正式复测（21×3×2×8=1008场），三关全部达标，其余各关结果与上一轮相同。",
    "",
    "第4批新增第22–25关，制作时同样按8种子调过。引擎新增“某事件已发生则不再触发”的条件后，第12关第1回合就截断车队时不再刷第2回合的车队尾巴，硬核默认一度升到87.5%；改为在截击区北面的公路上放守路护卫（老玩家3队、硬核5队，不随车队投降），复调到老玩家默认62.5%、硬核默认25%。按同一口径与第1–21关一起正式复测（25×3×2×8=1200场），第12、22–25关全部达标，其余各关结果与上一轮相同。",
    "",
    "第5批新增第26、27关，制作时同样按8种子调过，并用24种子复核。第27关不能征兵、没有复活，空天突击兵远强于仿生兵，所以开局把5队仿生兵换成人形战斗装甲、两路反扑各带1台战甲、狂风只身赶到；老玩家加4队仿生兵（其中2队只在老玩家档），硬核在共有的2队之外另加2队。第26关老玩家只加2队仿生兵（1队满编、1队挨过天雷的半残），硬核另加2队，两档互不叠加。按同一口径与第1–25关一起正式复测（27×3×2×8=1296场），第26、27关全部达标；同批修了“没有己方避难所时全军覆没不判负”，第7、9、22–25关输掉的局因此提前结束、平均回合变短，各关胜率与上一轮相同。",
    "",
    "第6批新增第12关（青石县大捷，原第12关起顺延一位）。这一关不能征兵、没有复活，回合上限9；萌新只打基础守军，老玩家在三道防线各加驻守枪手和皮卡，并在印刷厂、居民区告破和第4回合各来一批西洲援军的皮卡先头（其中5队只在老玩家档），硬核在共有部队之外另加5队驻守枪手和4队事件增援。同批修了机器人：占不了地的部队（飞机、火炮）不再停在还没拿下的占领目标上堵住步兵，全部关卡按同一口径重新复测；钢铁之心夜战的硬核默认因此从25%升到37.5%，硬核第三波补1只蝠翼人后回到25%。",
    "",
    "第6批新增第13关（松林峪大捷）。不能征兵、没有复活，回合上限15；二十七辆坦克和死亡兵团的结局都由剧情决定，难度只动第8回合反攻之后：老玩家在松林里多11队退下来接着打的掠夺者（其中9队只在老玩家档），硬核在共有的2队之外另加2队三星。",
    "",
    "第6批新增第15、16关（79号避难所开荒、雾中斩首永氏，原第15关起顺延两位）。两关都不能征兵、没有复活。第15关回合上限22：萌新和硬核打同一批守军，死亡兵团两批援军都是二级老兵；老玩家在行政楼南半边多3队野人和狼蛛（只在老玩家档）。第16关回合上限10，三档兵力相同，差别只来自敌军生命倍率和出战将领名额。",
    "",
    "第6批新增第19关（丰饶之都，原第19关起顺延一位）。不能征兵、没有复活，回合上限12；守河堤的前半段三档兵力相同（开局12队正规步兵、2队迫击炮、1门榴弹炮，两队预备队让机器人在前半段稳住两座门），难度只动第8回合之后的反击：老玩家多2队二级断后部队（1队顶在西线工事前不退），硬核另加1队三级。开局没有可出战的联盟将领，养成只通过第8回合随飞艇到的楚光起作用。",
    "",
    "第6批新增第21关（G40闪电突破，原第21关起顺延一位）。不能征兵、没有复活，回合上限6，最早第4回合空袭之后才能过关；各档自然打完的回合数很集中，难度靠拖慢推进来拉开：老玩家在公路、垭口和哨所周围多20队驻守步兵（其中11队只在老玩家档，三星高士气），硬核在共有的9队之外另加9队；第3回合两档各再多2队。养成只通过鼹鼠、楚光（钢铁之心号）和蚊子三名剧情将领起作用。",
    "",
    "第6批新增第9关（五环线遭遇战，原第9关起顺延一位；上面几条里的关卡序号是当时的编号，现在各加一）。不能征兵、没有复活，回合上限12，最早第5回合乌仇狂化上场之后才能过关。萌新打7队佣兵加第3回合围楼的2队；老玩家开局多3队、围楼多1队（都只在老玩家档）；硬核少带一名将领、敌军生命更高，所以开局只多2队、围楼多1队，队数反而比老玩家少一队。乌仇生命220。",
    "第6批新增第13关（丛林中的激战，原第13关起再顺延一位）。不能征兵、没有复活，回合上限12，要打开笼子并拿下控制室。萌新打8群铁背猿（第2回合吓跑2群）、第3回合冲回来的3群、巨蛋里6队掠夺者（塔台斥候开局被狙掉）和第5回合红了眼的2队。老玩家开局多3群猴和1队巨蛋守军、冲锋多2群、红眼多1队（都只在老玩家档）；硬核少带一名将领、敌军生命更高，所以开局只多1群猴和1队守军、冲锋多1群、红眼多1队。这一关主要靠回合数卡：我方几乎没有损失，输的都是超时。",
    "",
    "第6批新增第15关（松林峪南坡阻击，原第15关起再顺延一位）。不能征兵、没有复活，回合上限10；南坡高地和身后的山路口整场不能丢。萌新打铁牙的7队暴徒（第3回合殿后的2队逃散）和第5回合冲坡的3队，北坡的迫击炮和百人队由第8回合的火箭弹解决，不用打。老玩家开局多4队（2队冲高地、2队从两翼绕向山路口）、冲坡多3队（1队冲高地、2队绕后）、第8回合多2队下山接应（守在松林中段，要打垮）；硬核少带一名将领、敌军生命更高，开局同样多4队、冲坡多4队、接应4队。萌新固定第8回合过关、零损失；老玩家和硬核输在山路口被绕后或超时。",
    "",
    "第6批新增第16关（勇士行动，原第16关起再顺延一位）。不能征兵、没有复活，回合上限10。我方7队空降兵散着落地、都不满员，第4回合再落3队，每回收一只空投箱多一队；要占下公寓楼（电台）和第四医院，两处都到手后的下一回合报坐标，再守两个回合，航弹炸平工厂才赢，最快第6回合。萌新打9队掠夺者、第2回合坐卡车来的3队、第5回合的2队追兵。老玩家开局多2队岗哨、卡车多3队、追兵多3队；硬核少带一名将领、敌军生命更高，卡车只多2队，其余同老玩家。这一关对追兵数量很敏感：硬核若再加一队，默认和养成都掉到两成以下。",
    "",
    "第6批新增第17关（夜袭电视台，原第17关起再顺延一位）。不能征兵、没有复活，回合上限12。我方7队（6队步兵、1队迫击炮），第1回合夜十打掉两名哨兵，第2回合有2队守军被北边的动静调走。要占下西侧楼（放炸药）和车库入口；两处都到手，弹簧刀当场炸掉坦克和两辆防空卡车，同时有人冲向弹药库，下一回合弹药库殉爆才赢，最快第5回合。坦克和防空卡车停在离车库入口三格的地方、原地不动，不是目标。萌新打13队掠夺者，第4、第7回合各来2队。老玩家开局多2队岗哨，第4、第7回合各多2队，冲向弹药库的多1队；硬核少带一名将领、敌军生命更高，第4回合只多1队，其余同老玩家。这一关硬核档对第4回合的队伍数量很敏感：多一队，带养成掉到两成五；再少一队岗哨，默认升到六成。",
    "",
    "第6批新增第25关（徘徊者，原第25关起再顺延一位）。不能征兵、没有复活，回合上限12。我方14队（7队二号坦克、5队二号B型坦克歼击车、2队步兵），第3回合B组2队半残步兵到场（伊蕾娜在其中）。徘徊者立在沙丘上，双方互不攻击；第4~6回合四辆坦歼按剧情被逐一击毁，第6回合鼹鼠的车掉125血，第7回合电容器修好，之后轻坦在我方手里徘徊者当场被击毁，再加上出口在手才赢，最快第7回合。敌军不听进攻目标：离出口、轻坦最近的一队会回去守，所以难度是靠各波敌军的出场位置定的——两翼的轻坦都出在防线以东（不去守点），第5回合的追兵和第7回合的步兵队出在防线以西。萌新打4辆埋着的重坦（南侧3辆开局半残）、4队散兵坑步兵、2+2辆轻坦、第5回合1辆重坦1辆七成血的轻坦、第7回合1队步兵。老玩家开局多1辆轻坦1队步兵，第2回合多1辆轻坦，第5回合多1辆专门去守出口的轻坦，第7回合多1队步兵；硬核只在开局多1辆轻坦1队步兵、第2回合多1辆轻坦，靠敌军生命更高拉开。老玩家和硬核只带得了鼹鼠、伊蕾娜两名将领，所以比萌新难得多；守出口的那辆轻坦满血时硬核带养成只有三成七，降到七成血后达标。",
    "",
    "机器人局限：用贪心六边形距离推进，不规划多回合绕路；不预判剧情炮击、不部署额外精英、不建补给站，不协调多队防线。养成并不保证每组8个种子胜率单调提高，兵力变化会改变贪心决策。8种子步长12.5%，不能当作人类胜率。",
    "", "## 实际倍率", "", "|难度|敌军生命|敌军科技|生产资金/收入/上限|玩家资金|复活点|军功|", "|---|---:|---:|---|---:|---:|---:|");
  for (const d of Object.values(DIFFICULTIES)) lines.push(`|${d.name}|${d.enemyHpMult}|${d.enemyTechLevel}|${d.enemyProduction.fundsMult}/${d.enemyProduction.incomeMult}/${d.enemyProduction.maxProducedMult}|${d.playerFundsMult}|${d.respawnPointsMult}|${d.meritMult}|`);
  lines.push("", "## 按关加码（基础兵数，不含生产）", "", "|关卡|老玩家驻军|仅老玩家驻军|硬核追加驻军|老玩家事件增援|仅老玩家事件增援|硬核追加事件增援|", "|---|---:|---:|---:|---:|---:|---:|");
  for (const s of SCENARIOS) {
    const spawns = (g: "veteran" | "veteranOnly" | "hardcore") => (s.events ?? []).reduce((n, e) => n + (e.difficultySpawns?.[g]?.length ?? 0), 0);
    lines.push(`|${stageNo(s)}|${s.difficultyUnits?.veteran?.length ?? 0}|${s.difficultyUnits?.veteranOnly?.length ?? 0}|${s.difficultyUnits?.hardcore?.length ?? 0}|${spawns("veteran")}|${spawns("veteranOnly")}|${spawns("hardcore")}|`);
  }
  lines.push("", "军功倍率由界面结算；生产 maxAlive 不随难度缩放。", "");
  if (ONLY.length) console.info(lines.filter(l => /^\|\d|^- |^全部目标/.test(l)).join("\n"));
  else writeFileSync("docs/difficulty_sim.md", lines.join("\n"), "utf8");
  expect(lines.filter(l => /^\|\d/.test(l))).toHaveLength(SCENARIOS.length * (DIFFICULTY_ORDER.length * 2 + 2));
});

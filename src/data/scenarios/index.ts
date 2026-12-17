import type { ScenarioDef } from "../../engine/types";
import { stageEliteIds } from "../elites";
import { FACTION_LINE_GENERAL_CAP, STAGE_DIFFICULTY_MULTS, STAGE_GENERAL_CAPS, isFactionLineStage } from "./difficultyTuning";
import { STAGE_NORTH_GATE_211 } from "./stageNorthGate211";
import { STAGE_NIGHT_RAID_211 } from "./stageNightRaid211";
import { STAGE_01_WETLAND_211 } from "./stage01Wetland211";
import { STAGE_02_BETTE_211 } from "./stage02Bette211";
import { STAGE_STREET76_211 } from "./stageStreet76211";
import { STAGE_YUMU_211 } from "./stageYumu211";
import { STAGE_GARDEN_STREET_211 } from "./stageGardenStreet211";
import { STAGE_FUEL_ROD_212 } from "./stageFuelRod212";
import { STAGE_TN01_PIONEER_211 } from "./stageTn01Pioneer211";
import { STAGE_LEG01_IRONHEART_212 } from "./stageLeg01IronHeart212";
import { STAGE_LEG02_WANDERER_212 } from "./stageLeg02Wanderer212";
import { STAGE_LEG03_HILL330_212 } from "./stageLeg03Hill330212";
import { STAGE_LEG04_BLACKCLOUD_213 } from "./stageLeg04BlackCloud213";
import { STAGE_LEG05_CAVE_213 } from "./stageLeg05Cave213";
import { STAGE_LEG_HEAVEN_213 } from "./stageLegHeaven213";
import { STAGE_LEG06_GUANGTIAN_213 } from "./stageLeg06Guangtian213";
import { STAGE_LEG_SULAK_214 } from "./stageLegSulak214";
import { STAGE_LEG_SUNRISE_214 } from "./stageLegSunrise214";
import { STAGE_LEG_AKALE_214 } from "./stageLegAkale214";
import { STAGE_LEG_TIANDU_214 } from "./stageLegTiandu214";
import { STAGE_LEG07_RAVINKA_214 } from "./stageLeg07Ravinka214";
import { STAGE_LEG08_117TH_214 } from "./stageLeg08Rebel117th214";
import { STAGE_LEG09_BATOYA_215 } from "./stageLeg09Batoya215";
import { STAGE_LEG_WORLDTOWER_215 } from "./stageLegWorldTower215";
import { STAGE_TN_BLACKSTONE_212 } from "./stageTnBlackstone212";
import { STAGE_TN04_BROKENBLADE_213 } from "./stageTn04BrokenBlade213";
import { STAGE_TN05_NORTHISLAND_213 } from "./stageTn05NorthIsland213";
import { STAGE_TN_SERIK_214 } from "./stageTnSerik214";
import { STAGE_TN07_YONGYE_214 } from "./stageTn07Yongye214";
import { STAGE_TN08_SIEGE177TH_215 } from "./stageTn08Siege177th215";
import { STAGE_ADV01_BADGER_211 } from "./stageAdv01Badger211";
import { STAGE_ADV02_WETLAND_211 } from "./stageAdv02Wetland211";
import { STAGE_ADV_ZHONGZHOU_211 } from "./stageAdvZhongzhou211";
import { STAGE_ADV03_BLACKSNAKE_212 } from "./stageAdv03Blacksnake212";
import { STAGE_ADV04_GANGYA_212 } from "./stageAdv04Gangya212";
import { STAGE_ADV_QINGSHI_212 } from "./stageAdvQingshi212";
import { STAGE_ADV_SOUTH_SLOPE_212 } from "./stageAdvSouthSlope212";
import { STAGE_ADV_DRAGNET_212 } from "./stageAdvDragnet212";
import { STAGE_ADV05_SONGLIN_212 } from "./stageAdv05Songlin212";
import { STAGE_ADV06_WESTZHOU_212 } from "./stageAdv06Westzhou212";
import { STAGE_ADV_GUIXU_212 } from "./stageAdvGuixu212";
import { STAGE_ADV07_OUGE_213 } from "./stageAdv07Ouge213";
import { STAGE_ADV08_DELU_213 } from "./stageAdv08Delu213";
import { STAGE_ADV_GAEN_213 } from "./stageAdvGaen213";
import { STAGE_ADV_HOGE_213 } from "./stageAdvHoge213";
import { STAGE_ADV_FUSHAN_213 } from "./stageAdvFushan213";
import { STAGE_ADV_BROKENBLADE_213 } from "./stageAdvBrokenBlade213";
import { STAGE_ADV09_BLOODPEAK_213 } from "./stageAdv09Bloodpeak213";
import { STAGE_ADV10_WEIFU_213 } from "./stageAdv10Weifu213";
import { STAGE_ADV_HOLYLIGHT_213 } from "./stageAdvHolylight213";
import { STAGE_ADV_LUOSONG_213 } from "./stageAdvLuosong213";
import { STAGE_ADV11_VAULT13_215 } from "./stageAdv11Vault13215";
import { STAGE_ADV12_STATION_215 } from "./stageAdv12Station215";
import { STAGE_03_BROKENSWORD_211 } from "./stage03BrokenSword211";
import { STAGE_WINTERWILLOW_211 } from "./stageWinterWillow211";
import { STAGE_BATTERY_211 } from "./stageBattery211";
import { STAGE_NEWYEAR_211 } from "./stageNewYear211";
import { STAGE_04_SPRINGTHUNDER_212 } from "./stage04SpringThunder212";
import { STAGE_05_REDRIVER_212 } from "./stage05RedRiver212";
import { STAGE_06_65STREET_212 } from "./stage06Street65212";
import { STAGE_HIVE_212 } from "./stageHive212";
import { STAGE_JUNGLE_212 } from "./stageJungle212";
import { STAGE_QINGSHI_212 } from "./stageQingshi212";
import { STAGE_SONGLINYU_212 } from "./stageSonglinyu212";
import { STAGE_SOUTH_SLOPE_212 } from "./stageSouthSlope212";
import { STAGE_WARRIOR_212 } from "./stageWarrior212";
import { STAGE_SWITCHBLADE_212 } from "./stageSwitchblade212";
import { STAGE_VAULT79_212 } from "./stageVault79212";
import { STAGE_WOLF_RIDERS_212 } from "./stageWolfRiders212";
import { STAGE_YONGSHI_212 } from "./stageYongshi212";
import { STAGE_07_WESTZHOU_212 } from "./stage07WestZhou212";
import { STAGE_08_IRONHEART_212 } from "./stage08IronHeart212";
import { STAGE_09_530BASE_212 } from "./stage09Base530212";
import { STAGE_G53_FEINT_212 } from "./stageG53Feint212";
import { STAGE_10_LOSTVALLEY_212 } from "./stage10LostValley212";
import { STAGE_HARVEST_212 } from "./stageHarvest212";
import { STAGE_WANDERER_212 } from "./stageWanderer212";
import { STAGE_FIFTH_RING_212 } from "./stageFifthRing212";
import { STAGE_G40_BLITZ_212 } from "./stageG40Blitz212";
import { STAGE_ORCA_CRASH_212 } from "./stageOrcaCrash212";
import { STAGE_11_G40LINE_212 } from "./stage11G40Line212";
import { STAGE_12_HONEYBADGER_212 } from "./stage12HoneyBadger212";
import { STAGE_UPRISING_212 } from "./stageUprising212";
import { STAGE_13_FALCONPALACE_212 } from "./stage13FalconPalace212";
import { STAGE_FOG_213 } from "./stageFog213";
import { STAGE_TRIBUNAL_213 } from "./stageTribunal213";
import { STAGE_HOPETOWN_213 } from "./stageHopeTown213";
import { STAGE_REARGUARD_213 } from "./stageRearguard213";
import { STAGE_CHAMPION_213 } from "./stageChampion213";
import { STAGE_DUST_TOWN_213 } from "./stageDustTown213";
import { STAGE_14_BOULDER_212 } from "./stage14Boulder212";
import { STAGE_15_JINHE_213 } from "./stage15Jinhe213";
import { STAGE_HELL_213 } from "./stageHell213";
import { STAGE_WALL_213 } from "./stageWall213";
import { STAGE_WAVE_213 } from "./stageWave213";
import { STAGE_INSTITUTE_213 } from "./stageInstitute213";
import { STAGE_16_IRONHEART_NIGHT_213 } from "./stage16IronHeartNight213";
import { STAGE_GRAYWOLF_213 } from "./stageGraywolf213";
import { STAGE_FUSHAN_213 } from "./stageFushan213";
import { STAGE_WEIFU_213 } from "./stageWeifu213";
import { STAGE_NORTHISLAND_213 } from "./stageNorthIsland213";
import { STAGE_17_GOLDGALLON_213 } from "./stage17GoldGallon213";
import { STAGE_18_BROKENBLADE_213 } from "./stage18BrokenBlade213";
import { STAGE_19_BLOODPEAK_213 } from "./stage19BloodPeak213";
import { STAGE_20_SHAZHOU_213 } from "./stage20Shazhou213";
import { STAGE_21_DEATHCOAST_213 } from "./stage21DeathCoast213";
import { STAGE_22_LEEDSBOUR_214 } from "./stage22Leedsbour214";
import { STAGE_23_AKALE_214 } from "./stage23Akale214";
import { STAGE_24_RAVINKA_214 } from "./stage24Ravinka214";
import { STAGE_25_AVENT_215 } from "./stage25Avent215";
import { STAGE_26_VAULT13_215 } from "./stage26Vault13215";
import { STAGE_27_PARADISE_215 } from "./stage27Paradise215";
import { deploymentEntry } from "./deployment";
import { LEGACY_ALLIANCE_STAGE_IDS } from "../../engine/campaignProgress";

/**
 * 已实装的可出征剧本列表。
 * 严格遵循 `src/data/campaignCatalog.ts` 原著时间线与年代武器红线逐批编纂加入。
 * - 第一批（211年清泉北郊）：第1~3关（湿地公园与轮胎厂、解放贝特街、断剑行动117避难所）
 * - 第二批（212年）：第4~14关（春雷至巨石城之变）
 * - 第三批（213年）：第15~21关（天国降临、天堂之战、南海）；第17、20、21关是海战批
 * - 第四批（214~215年）：第22~25关（狮州、阿卡勒、拉文卡、亚文特）
 * - 第五批（215年终局）：第26~27关（13号避难所地表、拉格朗日空间站）
 */
export const CAMPAIGN_SCENARIOS: ScenarioDef[] = [
  STAGE_NORTH_GATE_211,
  STAGE_NIGHT_RAID_211,
  STAGE_01_WETLAND_211,
  STAGE_02_BETTE_211,
  STAGE_STREET76_211,
  STAGE_YUMU_211,
  STAGE_GARDEN_STREET_211,
  STAGE_03_BROKENSWORD_211,
  STAGE_WINTERWILLOW_211,
  STAGE_BATTERY_211,
  STAGE_NEWYEAR_211,
  STAGE_04_SPRINGTHUNDER_212,
  STAGE_FIFTH_RING_212,
  STAGE_05_REDRIVER_212,
  STAGE_06_65STREET_212,
  STAGE_HIVE_212,
  STAGE_JUNGLE_212,
  STAGE_FUEL_ROD_212,
  STAGE_QINGSHI_212,
  STAGE_SOUTH_SLOPE_212,
  STAGE_WARRIOR_212,
  STAGE_SWITCHBLADE_212,
  STAGE_SONGLINYU_212,
  STAGE_07_WESTZHOU_212,
  STAGE_VAULT79_212,
  STAGE_YONGSHI_212,
  STAGE_WOLF_RIDERS_212,
  STAGE_08_IRONHEART_212,
  STAGE_09_530BASE_212,
  STAGE_HARVEST_212,
  STAGE_WANDERER_212,
  STAGE_10_LOSTVALLEY_212,
  STAGE_G53_FEINT_212,
  STAGE_G40_BLITZ_212,
  STAGE_11_G40LINE_212,
  STAGE_ORCA_CRASH_212,
  STAGE_12_HONEYBADGER_212,
  STAGE_13_FALCONPALACE_212,
  STAGE_UPRISING_212,
  STAGE_14_BOULDER_212,
  STAGE_DUST_TOWN_213,
  STAGE_CHAMPION_213,
  STAGE_REARGUARD_213,
  STAGE_HOPETOWN_213,
  STAGE_TRIBUNAL_213,
  STAGE_FOG_213,
  STAGE_15_JINHE_213,
  STAGE_16_IRONHEART_NIGHT_213,
  STAGE_INSTITUTE_213,
  STAGE_WAVE_213,
  STAGE_WALL_213,
  STAGE_HELL_213,
  STAGE_17_GOLDGALLON_213,
  STAGE_GRAYWOLF_213,
  STAGE_FUSHAN_213,
  STAGE_18_BROKENBLADE_213,
  STAGE_19_BLOODPEAK_213,
  STAGE_WEIFU_213,
  STAGE_20_SHAZHOU_213,
  STAGE_NORTHISLAND_213,
  STAGE_21_DEATHCOAST_213,
  STAGE_22_LEEDSBOUR_214,
  STAGE_23_AKALE_214,
  STAGE_24_RAVINKA_214,
  STAGE_25_AVENT_215,
  STAGE_26_VAULT13_215,
  STAGE_27_PARADISE_215,
  // 阵营线（军团线、企业 · 南群岛 · 学院外传、狂潮线）
  STAGE_LEG01_IRONHEART_212,
  STAGE_LEG02_WANDERER_212,
  STAGE_LEG03_HILL330_212,
  STAGE_LEG04_BLACKCLOUD_213,
  STAGE_LEG05_CAVE_213,
  STAGE_LEG_HEAVEN_213,
  STAGE_LEG06_GUANGTIAN_213,
  STAGE_LEG_SULAK_214,
  STAGE_LEG_SUNRISE_214,
  STAGE_LEG_AKALE_214,
  STAGE_LEG_TIANDU_214,
  STAGE_LEG07_RAVINKA_214,
  STAGE_LEG08_117TH_214,
  STAGE_LEG09_BATOYA_215,
  STAGE_LEG_WORLDTOWER_215,
  STAGE_TN01_PIONEER_211,
  STAGE_TN_BLACKSTONE_212,
  STAGE_TN04_BROKENBLADE_213,
  STAGE_TN05_NORTHISLAND_213,
  STAGE_TN_SERIK_214,
  STAGE_TN07_YONGYE_214,
  STAGE_TN08_SIEGE177TH_215,
  STAGE_ADV01_BADGER_211,
  STAGE_ADV02_WETLAND_211,
  STAGE_ADV_ZHONGZHOU_211,
  STAGE_ADV03_BLACKSNAKE_212,
  STAGE_ADV04_GANGYA_212,
  STAGE_ADV_QINGSHI_212,
  STAGE_ADV_SOUTH_SLOPE_212,
  STAGE_ADV_DRAGNET_212,
  STAGE_ADV05_SONGLIN_212,
  STAGE_ADV06_WESTZHOU_212,
  STAGE_ADV_GUIXU_212,
  STAGE_ADV07_OUGE_213,
  STAGE_ADV08_DELU_213,
  STAGE_ADV_GAEN_213,
  STAGE_ADV_HOGE_213,
  STAGE_ADV_FUSHAN_213,
  STAGE_ADV_BROKENBLADE_213,
  STAGE_ADV09_BLOODPEAK_213,
  STAGE_ADV10_WEIFU_213,
  STAGE_ADV_HOLYLIGHT_213,
  STAGE_ADV_LUOSONG_213,
  STAGE_ADV11_VAULT13_215,
  STAGE_ADV12_STATION_215,
];

// 锁定主将集中在 deployment.ts 维护
for (const s of CAMPAIGN_SCENARIOS) s.deployment ??= deploymentEntry(s);
// 各关难度微调集中在 difficultyTuning.ts
for (const s of CAMPAIGN_SCENARIOS) s.difficultyMults ??= STAGE_DIFFICULTY_MULTS[s.id];
// 各关将领上限也在 difficultyTuning.ts
for (const s of CAMPAIGN_SCENARIOS) s.generalCap ??= STAGE_GENERAL_CAPS[s.id] ?? (isFactionLineStage(s.id) ? FACTION_LINE_GENERAL_CAP : undefined);
// 特种精英部队按原著章节解锁（src/data/elites.ts）
for (const s of CAMPAIGN_SCENARIOS) s.unlockedEliteIds = stageEliteIds(s);
// 地图画面（地区色调）原来跟着主线序号走；插关后序号会变，已有主线关按旧序号固定画面，新关要自己写 mapArtOrder
for (const s of CAMPAIGN_SCENARIOS) {
  const legacy = LEGACY_ALLIANCE_STAGE_IDS.indexOf(s.id);
  if (legacy >= 0) s.mapArtOrder ??= legacy + 1;
}

/**
 * 统一静态美术资源加载器（将领立绘、兵种切片、地标设施）
 * 与 Canvas 渲染器解耦，资源就绪后触发一次重绘即可无缝切换高精度贴图
 */
export interface LoadedAssets {
  units: Record<string, HTMLImageElement>;
  landmarks: Record<string, HTMLImageElement>;
  ready: boolean;
}

export const UNIT_ASSET_FILES: Record<string, string> = {
  k10_heavy_infantry: "./assets/units/k10_heavy_infantry.png",
  mutant_gunner: "./assets/units/mutant_gunner.png",
  mutant_hunter: "./assets/units/mutant_hunter.png",
  black_snake_merc: "./assets/units/black_snake_merc.png",
  torch_exo_raider: "./assets/units/torch_exo_raider.png",
  torch_mortar_exo: "./assets/units/torch_mortar_exo.png",
  inquisitor_executioner: "./assets/units/inquisitor_executioner.png",
  mutant_technical: "./assets/units/mutant_technical.png",
  goliath_bioweapon: "./assets/units/goliath_bioweapon.png",
  batwing: "./assets/units/batwing.png",
  nightmare_armor: "./assets/units/nightmare_armor.png",
  mutant_goblin: "./assets/units/mutant_goblin.png",
  oulong_brute: "./assets/units/oulong_brute.png",
  storm_shield_squad: "./assets/units/storm_shield_squad.png",
  enterprise_mercenary: "./assets/units/enterprise_mercenary.png",
  plague_monk: "./assets/units/plague_monk.png",
  alpha_commando: "./assets/units/alpha_commando.png",
  alliance_tank_1: "./assets/units/alliance_tank_1.png",
  alliance_tank_2: "./assets/units/alliance_tank_2.png",
  alliance_tank_2b: "./assets/units/alliance_tank_2b.png",
  alliance_wheeled_apc: "./assets/units/alliance_wheeled_apc.png",
  boulder_exo_militia: "./assets/units/boulder_exo_militia.png",
  x16_android: "./assets/units/x16_android.png",
  conqueror_11: "./assets/units/conqueror_11.png",
  wanderer_tank: "./assets/units/wanderer_tank.png",
  falcon_infantry: "./assets/units/falcon_infantry.png",
  falcon_royal_guard: "./assets/units/falcon_royal_guard.png",
  lion_regulars: "./assets/units/lion_regulars.png",
  camel_garrison: "./assets/units/camel_garrison.png",
  petra_cuirassier: "./assets/units/petra_cuirassier.png",
  slum_gang_gunmen: "./assets/units/slum_gang_gunmen.png",
  legion_quad_aa: "./assets/units/legion_quad_aa.png",
  honeybadger_restoration: "./assets/units/honeybadger_restoration.png",
  // 步兵系
  scavenger_militia: "./assets/units/scavenger_militia.png",
  raider_mob: "./assets/units/raider_mob.png",
  town_guard: "./assets/units/town_guard.png",
  graycoat_infantry: "./assets/units/graycoat_infantry.png",
  exo_infantry: "./assets/units/exo_infantry.png",
  power_armor: "./assets/units/power_armor.png",
  g9_blackswan: "./assets/units/g9_blackswan.png",
  desert_raiders: "./assets/units/desert_raiders.png",
  glider_airborne: "./assets/units/glider_airborne.png",
  legion_clone: "./assets/units/legion_clone.png",
  xilan_conscript: "./assets/units/xilan_conscript.png",
  // 变种人与异种系
  crawler_swarm: "./assets/units/crawler_swarm.png",
  bloodhand_rhino: "./assets/units/bloodhand_rhino.png",
  ghost_beetle: "./assets/units/ghost_beetle.png",
  tamed_deathclaw: "./assets/units/tamed_deathclaw.png",
  wild_deathclaw: "./assets/units/wild_deathclaw.png",
  mutant_cyborg: "./assets/units/mutant_cyborg.png",
  zombie_mutant: "./assets/units/zombie_mutant.png",
  plague_champion: "./assets/units/plague_champion.png",
  // 装甲系
  armed_pickup: "./assets/units/armed_pickup.png",
  hyena_apc: "./assets/units/hyena_apc.png",
  scorpion_ifv: "./assets/units/scorpion_ifv.png",
  chimera_ifv: "./assets/units/chimera_ifv.png",
  king_crab: "./assets/units/king_crab.png",
  alligator_apc: "./assets/units/alligator_apc.png",
  mutant_heavy_tank: "./assets/units/mutant_heavy_tank.png",
  beast_ifv: "./assets/units/beast_ifv.png",
  conqueror_5: "./assets/units/conqueror_5.png",
  conqueror_10: "./assets/units/tank.png",
  // 火炮系
  goblin_rocket: "./assets/units/goblin_rocket.png",
  mortar_squad: "./assets/units/mortar.png",
  howitzer_100mm: "./assets/units/artillery.png",
  mutant_recoilless: "./assets/units/mutant_recoilless.png",
  // 第 22~25 关新兵种
  alliance_tank_3: "./assets/units/alliance_tank_3.png",
  greyhound_recon: "./assets/units/greyhound_recon.png",
  field_gun_155: "./assets/units/field_gun_155.png",
  spg_155: "./assets/units/spg_155.png",
  fk1_defender: "./assets/units/fk1_defender.png",
  legion_aa_vehicle: "./assets/units/legion_aa_vehicle.png",
  servant_troops: "./assets/units/servant_troops.png",
  grey_mutant_merc: "./assets/units/grey_mutant_merc.png",
  conqueror_turret: "./assets/units/conqueror_turret.png",
  huonu_spg: "./assets/units/huonu_spg.png",
  heavy_artillery_400: "./assets/units/heavy_artillery_400.png",
  // 防空、特种机械与异种巨兽
  aa_quad_truck: "./assets/units/aa_truck.png",
  spider_drone: "./assets/units/spider_drone.png",
  stitched_behemoth: "./assets/units/stitched_behemoth.png",
  // 决战夜的剧情单位
  slime_tank: "./assets/units/slime_tank.png",
  spore_launcher_truck: "./assets/units/spore_launcher_truck.png",
  hive_queen: "./assets/units/hive_queen.png",
  enlightenment_turret: "./assets/units/enlightenment_turret.png",
  // 空军与浮空战列舰系
  mosquito_bomber: "./assets/units/mosquito_bomber.png",
  orca_gunship: "./assets/units/orca_gunship.png",
  cloudwing_gunship: "./assets/units/cloudwing_gunship.png",
  dagger_fighter: "./assets/units/dagger_fighter.png",
  thunder_fighter: "./assets/units/thunder_fighter.png",
  iron_heart_airship: "./assets/units/airship.png",
  // 海军系
  armed_freighter: "./assets/units/armed_freighter.png",
  federal_destroyer: "./assets/units/federal_destroyer.png",
  kraken_cruiser: "./assets/units/kraken_cruiser.png",
  dolphin_sub: "./assets/units/dolphin_sub.png",
  haiya_battleship: "./assets/units/haiya_battleship.png",
  // 独立特种精英
  death_corps_guard: "./assets/units/death_corps_guard.png",
  guard_corps: "./assets/units/guard_corps.png",
  burning_assault: "./assets/units/burning_assault.png",
  jungle_corps: "./assets/units/jungle_corps.png",
  goblin_ace_wing: "./assets/units/goblin_ace_wing.png",
  skeleton_panzer: "./assets/units/skeleton_panzer.png",
  iron_crossbow: "./assets/units/iron_crossbow.png",
  orbital_shock: "./assets/units/orbital_shock.png",
  celestial_mech: "./assets/units/celestial_mech.png",
  // 第 26、27 关新兵种
  celestial_android: "./assets/units/celestial_android.png",
  alliance_tank_4: "./assets/units/alliance_tank_4.png",
  legion_decurion: "./assets/units/legion_decurion.png",
  pioneer_power_armor: "./assets/units/pioneer_power_armor.png",
  pioneer_exo: "./assets/units/pioneer_exo.png",
  // 79 号避难所两关的新兵种
  vault79_tarantula: "./assets/units/vault79_tarantula.png",
  vault79_wildmen: "./assets/units/vault79_wildmen.png",
  berserk_mercenary: "./assets/units/berserk_mercenary.png",
  ironback_ape: "./assets/units/ironback_ape.png",
  deathclaw_matriarch: "./assets/units/deathclaw_matriarch.png",
  // 尘埃镇的纳果教徒
  nago_zealot: "./assets/units/nago_zealot.png",
  penal_infantry: "./assets/units/penal_infantry.png",
  graywolf_infantry: "./assets/units/graywolf_infantry.png",
  mold_tyrant: "./assets/units/mold_tyrant.png",
  mold_deathclaw: "./assets/units/mold_deathclaw.png",
  rotten_knight: "./assets/units/rotten_knight.png",
  mold_titan: "./assets/units/mold_titan.png",
  xia: "./assets/units/xia.png",
  // 冠军研究所的铁塔游击队（暂用拾荒民兵画像的拷贝，见 docs/backlog.md）
  tieta_guerrilla: "./assets/units/tieta_guerrilla.png",
  // 剧情单位的专用兵牌（数值沿用别的兵种，见 src/data/scenarios/unitDress.ts）
  alliance_infantry: "./assets/units/alliance_infantry.png",
  big_mushroom: "./assets/units/big_mushroom.png",
  blackstone_mutant: "./assets/units/blackstone_mutant.png",
  boluo_levy: "./assets/units/boluo_levy.png",
  boluo_regular: "./assets/units/boluo_regular.png",
  coastal_railgun: "./assets/units/coastal_railgun.png",
  corpse_hound: "./assets/units/corpse_hound.png",
  drone_swarm: "./assets/units/drone_swarm.png",
  e26_android: "./assets/units/e26_android.png",
  e26_power_armor: "./assets/units/e26_power_armor.png",
  goblin_shortgun: "./assets/units/goblin_shortgun.png",
  harpoon_cruiser: "./assets/units/harpoon_cruiser.png",
  legion_apc: "./assets/units/legion_apc.png",
  legion_command_car: "./assets/units/legion_command_car.png",
  legion_gunboat: "./assets/units/legion_gunboat.png",
  moon_scout: "./assets/units/moon_scout.png",
  mutant_bear: "./assets/units/mutant_bear.png",
  mutant_champion: "./assets/units/mutant_champion.png",
  mutant_rocketeer: "./assets/units/mutant_rocketeer.png",
  nuclear_sub: "./assets/units/nuclear_sub.png",
  oath_exo: "./assets/units/oath_exo.png",
  purge_team: "./assets/units/purge_team.png",
  purifier_squad: "./assets/units/purifier_squad.png",
  raider_mg_team: "./assets/units/raider_mg_team.png",
  raider_rocket_team: "./assets/units/raider_rocket_team.png",
  renhuang_evolved: "./assets/units/renhuang_evolved.png",
  sealion_armor: "./assets/units/sealion_armor.png",
  torch_paladin: "./assets/units/torch_paladin.png",
  torch_zealot: "./assets/units/torch_zealot.png",
  tower_fleshmass: "./assets/units/tower_fleshmass.png",
  tower_tentacle_thick: "./assets/units/tower_tentacle_thick.png",
  tower_tentacle_thin: "./assets/units/tower_tentacle_thin.png",
  w2_attacker: "./assets/units/w2_attacker.png",
  yandong_warrior: "./assets/units/yandong_warrior.png",
  south_construction_corps: "./assets/units/south_construction_corps.png",
  rat_player: "./assets/units/rat_player.png",
  fang_aa_truck: "./assets/units/fang_aa_truck.png",
  ld47_paratrooper: "./assets/units/ld47_paratrooper.png",
  ship_crew: "./assets/units/ship_crew.png",
  zhuanglan: "./assets/units/zhuanglan.png",
  xiaguang_power_armor: "./assets/units/xiaguang_power_armor.png",
  enterprise_mountain_infantry: "./assets/units/enterprise_mountain_infantry.png",
  wenzi_wood_plane: "./assets/units/wenzi_wood_plane.png",
};

export function getUnitAssetPath(defId: string): string | undefined {
  return UNIT_ASSET_FILES[defId];
}

const LANDMARK_ASSET_FILES: Record<string, string> = {
  shelter: "./assets/units/shelter_404.png",
  city: "./assets/units/city_hub.png",
};

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function preloadSpriteAssets(): Promise<LoadedAssets> {
  const uniquePaths = new Map<string, HTMLImageElement>();
  const allSrcs = new Set([...Object.values(UNIT_ASSET_FILES), ...Object.values(LANDMARK_ASSET_FILES)]);

  await Promise.all(
    Array.from(allSrcs).map(async (src) => {
      const img = await loadImg(src);
      if (img) uniquePaths.set(src, img);
    })
  );

  const units: Record<string, HTMLImageElement> = {};
  for (const [defId, src] of Object.entries(UNIT_ASSET_FILES)) {
    const img = uniquePaths.get(src);
    if (img) units[defId] = img;
  }

  const landmarks: Record<string, HTMLImageElement> = {};
  for (const [terrain, src] of Object.entries(LANDMARK_ASSET_FILES)) {
    const img = uniquePaths.get(src);
    if (img) landmarks[terrain] = img;
  }

  return {
    units,
    landmarks,
    ready: Object.keys(units).length > 0,
  };
}

export function getPortraitPath(generalId: string): string {
  return `./assets/portraits/${generalId}.png`;
}

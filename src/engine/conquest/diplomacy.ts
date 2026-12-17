// 纪年征服的外交：停战、结盟、解除同盟、背盟；电脑势力看形势求和、拉盟友、背刺
import { UNIT_DEFS } from "../../data/roster";
import type { GameState } from "../gameState";
import { conquestRelation, relationKey } from "../sides";
import type { ConquestRuntime, DiplomacyOffer, DiplomacyOfferKind, FactionId, UnitInstance } from "../types";
import { declareWar, nationName, pushNews } from "./actions";
import { armyStrength, liveNations, nationOf, nationsBorder, siteCount, withRelation } from "./rules";
export { playerFoes } from "./rules";

/** 停战后多少回合内谁也不能再宣战 */
export const TRUCE_TURNS = 10;
/** 解除同盟后多少回合内不能宣战（想马上打就只能背盟） */
export const BREAK_TRUCE_TURNS = 6;
/** 背盟以后多少回合内没人肯和它结盟 */
export const BETRAYAL_MEMORY = 20;
/** 电脑给玩家的提议留几回合 */
export const OFFER_TTL = 3;
/** 同一件事被拒绝后，隔几回合才能再提 */
export const ASK_COOLDOWN = 4;
/** 电脑向玩家提的事（玩家拒绝或者没理），隔久一点再提，免得每隔几回合就来一次 */
export const PLAYER_OFFER_COOLDOWN = 10;

const attackOf = (u: UnitInstance) => UNIT_DEFS[u.defId]?.attack ?? 0;

/** 势力的实力：部队（血量 × 攻击）加城的数量 */
export function nationPower(state: GameState, f: FactionId): number {
  return armyStrength(state.units, f, attackOf) + siteCount(state.tiles, f) * 2;
}

function setRuntime(state: GameState, patch: Partial<ConquestRuntime>): GameState {
  return { ...state, scenario: { ...state.scenario, conquest: { ...state.scenario.conquest!, ...patch } } };
}

/** 停战期还剩几回合（0 = 不在停战期） */
export function truceLeft(state: Pick<GameState, "scenario" | "turn">, a: FactionId, b: FactionId): number {
  const until = state.scenario.conquest?.truces?.[relationKey(a, b)] ?? 0;
  return Math.max(0, until - state.turn);
}

/** 这个势力最近背过盟（多少回合前；没有为 null） */
export function betrayedAgo(state: Pick<GameState, "scenario" | "turn">, f: FactionId): number | null {
  const t = state.scenario.conquest?.betrayals?.[f];
  return t === undefined || state.turn - t > BETRAYAL_MEMORY ? null : state.turn - t;
}

/** 这件事被拒绝后还要等几回合才能再提 */
export function askCooldown(state: Pick<GameState, "scenario" | "turn">, from: FactionId, to: FactionId, kind: DiplomacyOfferKind): number {
  const t = state.scenario.conquest?.asked?.[`${from}>${to}:${kind}`];
  const cooldown = to === state.scenario.playerFaction ? PLAYER_OFFER_COOLDOWN : ASK_COOLDOWN;
  return t === undefined ? 0 : Math.max(0, t + cooldown - state.turn);
}

function markAsked(state: GameState, from: FactionId, to: FactionId, kind: DiplomacyOfferKind): GameState {
  const c = state.scenario.conquest!;
  return setRuntime(state, { asked: { ...(c.asked ?? {}), [`${from}>${to}:${kind}`]: state.turn } });
}

/** 两个势力共同的敌人（都和它在打；异种和谁都打，不算） */
export function commonEnemies(state: GameState, a: FactionId, b: FactionId): FactionId[] {
  const s = state.scenario;
  return liveNations(s)
    .filter((n) => n.id !== a && n.id !== b && !n.alwaysHostile && conquestRelation(s, a, n.id) === "war" && conquestRelation(s, b, n.id) === "war")
    .map((n) => n.id);
}

/** 在打的仗（异种不算一条战线：和谁都在打，也谈不了） */
function warsOf(state: GameState, f: FactionId): FactionId[] {
  const s = state.scenario;
  return liveNations(s).filter((n) => n.id !== f && !n.alwaysHostile && conquestRelation(s, f, n.id) === "war").map((n) => n.id);
}

/** 两方是不是世仇（不停战、不结盟） */
export function isFeud(state: Pick<GameState, "scenario">, a: FactionId, b: FactionId): boolean {
  return state.scenario.conquest?.feuds?.includes(relationKey(a, b)) ?? false;
}

// ───────────────────────── 电脑怎么回应 ─────────────────────────

/**
 * 电脑 ai 愿不愿意和 other 停战：打不过、或者同时在打好几仗时愿意；占着上风不停。
 * 返回 null 表示同意，否则是拒绝的理由（给玩家看）。
 */
export function ceasefireRefusal(state: GameState, ai: FactionId, other: FactionId): string | null {
  const n = nationOf(state.scenario, ai);
  if (!n || n.eliminated) return "这个势力已经不在了";
  if (n.alwaysHostile) return "异种不谈判";
  if (conquestRelation(state.scenario, ai, other) !== "war") return "双方没有在交战";
  if (isFeud(state, ai, other)) return "双方是世仇，只有一方覆灭才算完";
  const ratio = nationPower(state, ai) / Math.max(1, nationPower(state, other));
  const fronts = warsOf(state, ai).length;
  if (ratio < 0.85) return null;
  if (fronts >= 2 && ratio < 1.4) return null;
  return ratio >= 1.6 ? "他们正占着上风，不打算停手" : "他们觉得还能再打一阵";
}

/** 电脑 ai 愿不愿意和 other 结盟：有共同的敌人，或者对方强得多；背过盟的不要 */
export function allianceRefusal(state: GameState, ai: FactionId, other: FactionId): string | null {
  const n = nationOf(state.scenario, ai);
  if (!n || n.eliminated) return "这个势力已经不在了";
  if (n.alwaysHostile) return "异种不谈判";
  const rel = conquestRelation(state.scenario, ai, other);
  if (rel === "war") return "双方正在交战，先停战";
  if (rel === "ally") return "已经是同盟";
  if (isFeud(state, ai, other)) return "双方是世仇";
  if (betrayedAgo(state, other) !== null) return "你们不久前背弃过盟友，没人信得过";
  const ratio = nationPower(state, other) / Math.max(1, nationPower(state, ai));
  if (commonEnemies(state, ai, other).length > 0 && ratio > 0.35) return null;
  if (ratio >= 2) return null;
  return commonEnemies(state, ai, other).length ? "他们觉得你们太弱，帮不上忙" : "你们没有共同的敌人";
}

// ───────────────────────── 关系变化 ─────────────────────────

export function makePeace(state: GameState, a: FactionId, b: FactionId, turns = TRUCE_TURNS): GameState {
  const c = state.scenario.conquest!;
  const next = setRuntime(state, {
    ...withRelation(c, a, b, "peace"),
    truces: { ...(c.truces ?? {}), [relationKey(a, b)]: state.turn + turns },
  });
  const p = state.scenario.playerFaction;
  const name = (f: FactionId) => (f === p ? "我方" : nationName(state, f));
  return pushNews(next, `${name(a)}和${name(b)}停战，${turns} 回合内互不宣战。`, a === p || b === p ? "alliance" : "system");
}

export function makeAlliance(state: GameState, a: FactionId, b: FactionId): GameState {
  const c = state.scenario.conquest!;
  const next = setRuntime(state, withRelation(c, a, b, "ally"));
  const p = state.scenario.playerFaction;
  const name = (f: FactionId) => (f === p ? "我方" : nationName(state, f));
  return pushNews(next, `${name(a)}和${name(b)}结成同盟。`, a === p || b === p ? "alliance" : "system");
}

/** 解除同盟：回到中立，之后几回合内不能宣战 */
export function dissolveAlliance(state: GameState, by: FactionId, other: FactionId): GameState {
  if (conquestRelation(state.scenario, by, other) !== "ally") return state;
  const c = state.scenario.conquest!;
  const next = setRuntime(state, {
    ...withRelation(c, by, other, "peace"),
    truces: { ...(c.truces ?? {}), [relationKey(by, other)]: state.turn + BREAK_TRUCE_TURNS },
  });
  const p = state.scenario.playerFaction;
  const name = (f: FactionId) => (f === p ? "我方" : nationName(state, f));
  return pushNews(next, `${name(by)}解除了和${name(other)}的同盟。`, by === p || other === p ? "alliance" : "system");
}

/** 背盟：直接对盟友宣战，之后很久没人肯和它结盟 */
export function betrayAlly(state: GameState, by: FactionId, ally: FactionId): GameState {
  if (conquestRelation(state.scenario, by, ally) !== "ally") return state;
  const c = state.scenario.conquest!;
  let next = setRuntime(state, {
    ...withRelation(c, by, ally, "peace"),
    betrayals: { ...(c.betrayals ?? {}), [by]: state.turn },
  });
  const p = state.scenario.playerFaction;
  next = pushNews(
    next,
    by === p ? `我方背弃了和${nationName(state, ally)}的同盟！` : `${nationName(state, by)}背弃同盟，偷袭${ally === p ? "我方" : nationName(state, ally)}！`,
    ally === p ? "enemy" : by === p ? "alliance" : "system"
  );
  return declareWar(next, by, ally);
}

// ───────────────────────── 玩家的外交操作 ─────────────────────────

export type DiplomacyResult = { state: GameState; accepted: boolean; message: string };

/** 玩家向交战的势力求和 */
export function playerProposeCeasefire(state: GameState, target: FactionId): DiplomacyResult {
  const p = state.scenario.playerFaction;
  const wait = askCooldown(state, p, target, "ceasefire");
  if (wait) return { state, accepted: false, message: `刚被拒绝过，${wait} 回合后才能再提` };
  const why = ceasefireRefusal(state, target, p);
  if (why) {
    const next = pushNews(markAsked(state, p, target, "ceasefire"), `${nationName(state, target)}拒绝停战：${why}。`, "enemy");
    return { state: next, accepted: false, message: `${nationName(state, target)}拒绝停战：${why}` };
  }
  return { state: makePeace(state, p, target), accepted: true, message: `${nationName(state, target)}同意停战` };
}

/** 玩家向中立的势力提议结盟 */
export function playerProposeAlliance(state: GameState, target: FactionId): DiplomacyResult {
  const p = state.scenario.playerFaction;
  const wait = askCooldown(state, p, target, "alliance");
  if (wait) return { state, accepted: false, message: `刚被拒绝过，${wait} 回合后才能再提` };
  const why = allianceRefusal(state, target, p);
  if (why) {
    const next = pushNews(markAsked(state, p, target, "alliance"), `${nationName(state, target)}拒绝结盟：${why}。`);
    return { state: next, accepted: false, message: `${nationName(state, target)}拒绝结盟：${why}` };
  }
  return { state: makeAlliance(state, p, target), accepted: true, message: `${nationName(state, target)}同意结盟` };
}

/** 现在还挂着的、给玩家的提议 */
export function openOffers(state: GameState): DiplomacyOffer[] {
  const c = state.scenario.conquest;
  if (!c) return [];
  const p = state.scenario.playerFaction;
  return (c.offers ?? []).filter((o) => {
    if (o.to !== p || state.turn - o.turn >= OFFER_TTL) return false;
    const n = nationOf(state.scenario, o.from);
    if (!n || n.eliminated) return false;
    const rel = conquestRelation(state.scenario, o.from, p);
    return o.kind === "ceasefire" ? rel === "war" : rel === "peace";
  });
}

/** 玩家答复电脑的提议 */
export function playerAnswerOffer(state: GameState, offer: DiplomacyOffer, accept: boolean): GameState {
  const c = state.scenario.conquest!;
  let next = setRuntime(state, { offers: (c.offers ?? []).filter((o) => !(o.from === offer.from && o.kind === offer.kind)) });
  if (!openOffers(state).some((o) => o.from === offer.from && o.kind === offer.kind)) return next;
  if (!accept) {
    next = markAsked(next, offer.from, offer.to, offer.kind);
    return pushNews(next, `我方拒绝了${nationName(state, offer.from)}的${offer.kind === "ceasefire" ? "停战" : "结盟"}提议。`);
  }
  return offer.kind === "ceasefire" ? makePeace(next, offer.from, offer.to) : makeAlliance(next, offer.from, offer.to);
}

// ───────────────────────── 电脑的外交 ─────────────────────────

/** 电脑提一件事：对电脑当场定，对玩家挂成提议 */
function propose(state: GameState, from: FactionId, to: FactionId, kind: DiplomacyOfferKind): GameState {
  if (askCooldown(state, from, to, kind)) return state;
  const p = state.scenario.playerFaction;
  if (to === p) {
    const c = state.scenario.conquest!;
    if ((c.offers ?? []).some((o) => o.from === from && o.kind === kind && state.turn - o.turn < OFFER_TTL)) return state;
    const next = setRuntime(markAsked(state, from, to, kind), { offers: [...(c.offers ?? []), { from, to, kind, turn: state.turn }] });
    return pushNews(next, `${nationName(state, from)}向我方提议${kind === "ceasefire" ? "停战" : "结盟"}（在势力与外交里答复）。`, "alliance");
  }
  const refusal = kind === "ceasefire" ? ceasefireRefusal(state, to, from) : allianceRefusal(state, to, from);
  if (refusal) return markAsked(state, from, to, kind);
  return kind === "ceasefire" ? makePeace(state, from, to) : makeAlliance(state, from, to);
}

/**
 * 电脑势力每回合的外交（在造兵前）：
 * 1. 盟友弱得多、自己又闲着，偶尔背盟吞掉它；
 * 2. 打不过的仗求和；
 * 3. 和同样在打某个敌人的中立势力拉同盟。
 */
export function aiDiplomacy(state: GameState, f: FactionId, roll: (key: string) => number): GameState {
  const s = state.scenario;
  const n = nationOf(s, f);
  if (!n || n.eliminated || n.alwaysHostile || state.turn < 6) return state;
  const others = liveNations(s).filter((o) => o.id !== f && !o.alwaysHostile);
  const mine = nationPower(state, f);
  const wars = warsOf(state, f);
  // 世仇谈不了和
  const talkable = wars.filter((w) => !isFeud(state, f, w));

  // 1. 背盟：自己没有别的仗打，盟友就在边上、实力不到自己的四成
  if (!wars.length) {
    for (const o of others) {
      if (conquestRelation(s, f, o.id) !== "ally") continue;
      if (!nationsBorder(state.tiles, f, o.id, 7)) continue;
      if (nationPower(state, o.id) * 2.5 > mine) continue;
      if (roll(`betray:${o.id}`) < 0.12) return betrayAlly(state, f, o.id);
    }
  }

  // 2. 求和：找最难打的那一仗
  let cur = state;
  const worst = talkable
    .map((w) => ({ w, ratio: mine / Math.max(1, nationPower(state, w)) }))
    .sort((a, b) => a.ratio - b.ratio)[0];
  if (worst && (worst.ratio < 0.75 || (wars.length >= 2 && worst.ratio < 1.1)) && roll(`peace:${worst.w}`) < 0.35) {
    cur = propose(cur, f, worst.w, "ceasefire");
  }

  // 3. 拉盟友：一起在打同一个敌人的中立势力
  if (wars.length && roll("ally") < 0.3) {
    const partner = others
      .filter((o) => conquestRelation(cur.scenario, f, o.id) === "peace" && commonEnemies(cur, f, o.id).length > 0 && betrayedAgo(cur, o.id) === null)
      .sort((a, b) => nationPower(cur, b.id) - nationPower(cur, a.id))[0];
    if (partner) cur = propose(cur, f, partner.id, "alliance");
  }
  return cur;
}

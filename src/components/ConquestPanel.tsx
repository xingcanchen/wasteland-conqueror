// 纪年征服的局内面板：各势力实力排行、外交（宣战）、军备代际、战况快报、大局已定时提前结算
import { useState } from "react";
import { Flag, Globe, Handshake, Swords, Unlink, X } from "lucide-react";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { canSettleConquest, generationBlockReason, playerGenCost } from "../engine/conquest/actions";
import { playerGeneralPool } from "../engine/conquest/focus";
import { hqGeneralIds } from "../engine/progression";
import { treeOf } from "../data/conquest/focusTrees";
import { chosenLine } from "../engine/conquest/focus";
import { FocusTreeBox } from "./FocusTreeBox";
import { askCooldown, betrayedAgo, isFeud, openOffers, truceLeft } from "../engine/conquest/diplomacy";
import { elitesUnlockedAt } from "../engine/conquest/generals";
import { playerRoster } from "../engine/conquest/focus";
import {
  EARLY_SETTLE_SHARE,
  MAX_GEN,
  declareWarBlockReason,
  genEra,
  nationOf,
  playerSiteShare,
  siteCount,
  TECH_INCOME,
} from "../engine/conquest/rules";
import type { GameState } from "../engine/gameState";
import { conquestRelation } from "../engine/sides";
import type { DiplomacyOffer, FactionId } from "../engine/types";
import { FACTION_COLORS } from "../styles/palette";

interface ConquestPanelProps {
  state: GameState;
  disabled: boolean;
  onDeclareWar: (target: FactionId) => void;
  /** 求和、结盟：返回电脑的答复 */
  onProposeCeasefire: (target: FactionId) => string;
  onProposeAlliance: (target: FactionId) => string;
  onDissolveAlliance: (target: FactionId) => void;
  onBetray: (target: FactionId) => void;
  onAnswerOffer: (offer: DiplomacyOffer, accept: boolean) => void;
  onResearchGen: () => void;
  onStartFocus: (id: string) => void;
  onSettle: () => void;
  onClose: () => void;
}

const RELATION_TEXT = { war: "交战", peace: "中立", ally: "同盟" } as const;

export function ConquestPanel({
  state,
  disabled,
  onDeclareWar,
  onProposeCeasefire,
  onProposeAlliance,
  onDissolveAlliance,
  onBetray,
  onAnswerOffer,
  onResearchGen,
  onStartFocus,
  onSettle,
  onClose,
}: ConquestPanelProps) {
  /** 要二次确认的操作：宣战、背盟 */
  const [confirm, setConfirm] = useState<{ f: FactionId; kind: "war" | "betray" } | null>(null);
  /** 电脑对上一次提议的答复 */
  const [reply, setReply] = useState<string | null>(null);
  const offers = openOffers(state);
  const s = state.scenario;
  const c = s.conquest!;
  const player = s.playerFaction;
  const me = nationOf(s, player)!;
  const rows = c.nations
    .map((n) => ({
      n,
      cities: siteCount(state.tiles, n.id),
      units: state.units.filter((u) => u.hp > 0 && u.faction === n.id).length,
    }))
    .sort((a, b) => Number(!!a.n.eliminated) - Number(!!b.n.eliminated) || b.cities - a.cities || b.units - a.units);
  const share = playerSiteShare(s, state.tiles);
  const nextGen = me.gen < MAX_GEN ? me.gen + 1 : null;
  const genBlock = generationBlockReason(state);
  const nowUnits = new Set(playerRoster(s));
  const nextUnits = nextGen ? playerRoster(s, nextGen).filter((id) => !nowUnits.has(id)) : [];
  const nextElites = nextGen ? elitesUnlockedAt(s, player, nextGen) : [];
  const nowGenerals = new Set(playerGeneralPool(s));
  const nextGenerals = nextGen ? playerGeneralPool(s, nextGen).filter((g) => !nowGenerals.has(g)) : [];
  const hqIds = new Set(hqGeneralIds());

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="brief-modal wc4-bevel cq-panel" onClick={(e) => e.stopPropagation()}>
        <div className="brief-header">
          <div className="modal-title-row">
            <Globe size={18} className="icon-gold" />
            <div>
              <div className="brief-kicker">第 {state.turn} 回合 · 全图 {Math.round(share * 100)}% 的城在我方手里</div>
              <h2>势力与外交</h2>
            </div>
          </div>
          <button type="button" className="hud-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <table className="cq-table">
          <thead>
            <tr>
              <th>势力</th>
              <th>城</th>
              <th>部队</th>
              <th>军备</th>
              <th>国策路线</th>
              <th>和我方</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ n, cities, units }) => {
              const rel = n.id === player ? null : conquestRelation(s, player, n.id);
              const truce = n.id === player ? 0 : truceLeft(state, player, n.id);
              const warBlock = n.id === player ? "我方" : declareWarBlockReason(s, player, n.id, state.turn);
              const live = !n.eliminated && n.id !== player && !n.alwaysHostile;
              const relText = n.eliminated
                ? `第 ${n.eliminatedTurn} 回合亡国`
                : !rel
                  ? ""
                  : n.alwaysHostile
                    ? "永远敌对"
                    : rel === "peace" && truce
                      ? `停战（${truce} 回合）`
                      : RELATION_TEXT[rel];
              const ask = (kind: "ceasefire" | "alliance") => askCooldown(state, player, n.id, kind);
              return (
                <tr key={n.id} className={n.eliminated ? "cq-dead" : n.id === player ? "cq-me" : ""}>
                  <td>
                    <span className="cq-swatch" style={{ background: FACTION_COLORS[n.id]?.primary ?? "#888" }} />
                    {n.name}
                    {n.id === player && <span className="cq-tag-me">我方</span>}
                  </td>
                  <td>{n.eliminated ? "—" : cities}</td>
                  <td>{n.eliminated ? "—" : units}</td>
                  <td>{n.eliminated ? "—" : `第 ${n.gen} 代`}</td>
                  <td>{n.eliminated ? "—" : (() => { const l = chosenLine(n); const t = treeOf(n.id); return l ? (l === "left" ? t.leftName : t.rightName) : "未定"; })()}</td>
                  <td className={rel === "war" ? "cq-rel-war" : rel === "ally" && n.id !== player ? "cq-rel-ally" : rel === "peace" ? "cq-rel-peace" : ""}>
                    {relText}
                    {live && isFeud(state, player, n.id) && <span className="cq-betrayer" title="原著里打到一方覆灭为止：不停战、不结盟">世仇</span>}
                    {betrayedAgo(state, n.id) !== null && !n.eliminated && <span className="cq-betrayer" title="不久前背弃过盟友">背盟者</span>}
                  </td>
                  <td className="cq-actions">
                    {live && confirm?.f === n.id ? (
                      <span className="cq-confirm">
                        <button
                          type="button"
                          className="hud-btn cq-war-btn"
                          disabled={disabled}
                          onClick={() => {
                            if (confirm.kind === "war") onDeclareWar(n.id);
                            else onBetray(n.id);
                            setConfirm(null);
                            setReply(null);
                          }}
                        >
                          {confirm.kind === "war" ? "确定宣战" : "确定背盟"}
                        </button>
                        <button type="button" className="hud-btn" onClick={() => setConfirm(null)}>算了</button>
                      </span>
                    ) : live && rel === "war" && !isFeud(state, player, n.id) ? (
                      <button
                        type="button"
                        className="hud-btn"
                        disabled={disabled || !!ask("ceasefire")}
                        title={ask("ceasefire") ? `刚被拒绝过，${ask("ceasefire")} 回合后才能再提` : `停战后 ${"10"} 回合内双方都不能宣战；打过的仗还要算，最后仍要打掉它才算赢`}
                        onClick={() => setReply(onProposeCeasefire(n.id))}
                      >
                        <Flag size={12} />
                        <span>求和</span>
                      </button>
                    ) : live && rel === "peace" ? (
                      <span className="cq-confirm">
                        <button
                          type="button"
                          className="hud-btn"
                          disabled={disabled || !!ask("alliance")}
                          title={ask("alliance") ? `刚被拒绝过，${ask("alliance")} 回合后才能再提` : "结盟后互不攻击；有共同的敌人时对方更愿意"}
                          onClick={() => setReply(onProposeAlliance(n.id))}
                        >
                          <Handshake size={12} />
                          <span>结盟</span>
                        </button>
                        <button
                          type="button"
                          className="hud-btn"
                          disabled={disabled || !!warBlock}
                          title={warBlock ?? "宣战后它变成你的敌人，但不会因此和你的其他敌人联手"}
                          onClick={() => setConfirm({ f: n.id, kind: "war" })}
                        >
                          <Swords size={12} />
                          <span>宣战</span>
                        </button>
                      </span>
                    ) : live && rel === "ally" ? (
                      <span className="cq-confirm">
                        <button type="button" className="hud-btn" disabled={disabled} title="回到中立，之后 6 回合内不能宣战" onClick={() => { onDissolveAlliance(n.id); setReply(null); }}>
                          <Unlink size={12} />
                          <span>解盟</span>
                        </button>
                        <button
                          type="button"
                          className="hud-btn cq-war-btn"
                          disabled={disabled}
                          title="立刻对盟友宣战；之后 20 回合内没有势力肯和你结盟"
                          onClick={() => setConfirm({ f: n.id, kind: "betray" })}
                        >
                          <Swords size={12} />
                          <span>背盟</span>
                        </button>
                      </span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {reply && <div className="cq-reply">{reply}</div>}
        {offers.length > 0 && (
          <div className="cq-offers">
            <div className="cq-gen-title">外交请求</div>
            {offers.map((o) => (
              <div key={`${o.from}:${o.kind}`} className="cq-offer">
                <span className="cq-swatch" style={{ background: FACTION_COLORS[o.from]?.primary ?? "#888" }} />
                <span className="cq-offer-text">
                  {nationOf(s, o.from)?.name}提议{o.kind === "ceasefire" ? "停战（10 回合内互不宣战）" : "结盟（互不攻击）"}
                  <span className="cq-offer-ttl">（{3 - (state.turn - o.turn)} 回合内答复）</span>
                </span>
                <button type="button" className="hud-btn hud-btn-primary" disabled={disabled} onClick={() => onAnswerOffer(o, true)}>接受</button>
                <button type="button" className="hud-btn" disabled={disabled} onClick={() => onAnswerOffer(o, false)}>拒绝</button>
              </div>
            ))}
          </div>
        )}
        <p className="cq-note">
          中立势力会看形势对你宣战，也能谈停战、结盟。打过你的势力要灭掉或者拉成盟友才算了结，停战不算；首都丢了就输。
        </p>

        <div className="cq-gen-box">
          <div className="cq-gen-title">
            军备：第 {me.gen} 代（能造 {genEra(s.era, me.gen)} 年及以前的兵种）· 科技点 {state.resources.tech}
          </div>
          {nextGen ? (
            <>
              <div className="cq-gen-next">
                升到第 {nextGen} 代要 {playerGenCost(state, nextGen)} 科技点。解锁：
                {(() => {
                  const own = nextUnits.filter((id) => me.roster.includes(id));
                  const foreign = nextUnits.length - own.length;
                  if (!nextUnits.length) return "没有新兵种";
                  return [own.length ? `本国兵种 ${own.map((id) => UNIT_DEFS[id]?.name ?? id).join("、")}` : "", foreign ? `外国兵种 ${foreign} 种` : ""].filter(Boolean).join("；");
                })()}
                {nextElites.length > 0 && `；特种兵 ${nextElites.map((id) => UNIT_DEFS[id]?.name ?? id).join("、")}`}
                {nextGenerals.length > 0 && `；将领 ${nextGenerals.map((g) => `${GENERAL_DEFS[g]?.name ?? g}${hqIds.has(g) ? "（要在司令部入伍）" : ""}`).join("、")}`}
              </div>
              <button type="button" className="hud-btn hud-btn-primary" disabled={disabled || !!genBlock} onClick={onResearchGen} title={genBlock ?? ""}>
                升级军备{genBlock ? `（${genBlock}）` : ""}
              </button>
            </>
          ) : (
            <div className="cq-gen-next">军备已经是最新一代。</div>
          )}
          <div className="cq-note">科技点每回合 +{TECH_INCOME.base}，每座城再 +{TECH_INCOME.perSite}；战斗科技（步兵、装甲、火炮）在城市的科技面板里研究。</div>
        </div>

        <FocusTreeBox state={state} disabled={disabled} onStart={onStartFocus} />
        <div className="cq-note">
          全兵种、全将领开放：别国的兵种也能造（银币贵 25%、合金贵 40%，国策和局外征服科技能减），别国将领要等他本国亡了才请得来。
        </div>

        {canSettleConquest(state) && (
          <div className="cq-settle">
            <span>全图 {Math.round(share * 100)}% 的城在我方手里（满 {Math.round(EARLY_SETTLE_SHARE * 100)}% 可提前结算）。</span>
            <button type="button" className="hud-btn hud-btn-primary" disabled={disabled} onClick={onSettle}>
              <Flag size={13} />
              <span>大局已定，结算胜利</span>
            </button>
          </div>
        )}

        <div className="cq-gen-title">战况快报</div>
        <div className="cq-news">
          {c.news.length === 0 && <div className="bm-dim">暂时没有大事。</div>}
          {[...c.news].reverse().slice(0, 30).map((line, i) => (
            <div key={i} className="cq-news-item">{line}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

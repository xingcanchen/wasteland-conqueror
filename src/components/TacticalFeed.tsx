import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Globe, ScrollText } from "lucide-react";
import { objectiveProgress, type GameState } from "../engine/gameState";
import { EARLY_SETTLE_SHARE, playerFoes, playerSiteShare, siteTiles } from "../engine/conquest/rules";
import { openOffers } from "../engine/conquest/diplomacy";
import { conquestRelation } from "../engine/sides";
import { objectiveTag } from "./objectiveTag";

interface TacticalFeedProps {
  gameState: GameState;
  /** 纪年征服：打开势力与外交面板 */
  onOpenConquest?: () => void;
}

/** 纪年征服的目标：交战势力的首都，已经灭掉的打勾 */
function ConquestGoals({ gameState }: { gameState: GameState }) {
  const s = gameState.scenario;
  const c = s.conquest!;
  const player = s.playerFaction;
  const sites = siteTiles(gameState.tiles);
  const mine = sites.filter((t) => t.owner === player).length;
  const capitalName = (q: number, r: number) => gameState.tiles.find((t) => t.q === q && t.r === r)?.label ?? "首都";
  const foeIds = new Set(playerFoes(gameState));
  const foes = c.nations.filter((n) => foeIds.has(n.id));
  const offers = openOffers(gameState);
  const beaten = c.nations.filter((n) => n.eliminated && n.eliminatedBy === player);
  return (
    <ul className="feed-obj-list">
      {foes.map((n) => (
        <li key={n.id} className="obj-pending">
          <Circle size={13} />
          <span>
            攻占{n.name}的首都{capitalName(n.capital.q, n.capital.r)}
            {conquestRelation(s, player, n.id) !== "war" && "（停战中）"}
          </span>
        </li>
      ))}
      {beaten.map((n) => (
        <li key={n.id} className="obj-ok">
          <CheckCircle2 size={13} />
          <span>已灭{n.name}（第 {n.eliminatedTurn} 回合）</span>
        </li>
      ))}
      {offers.length > 0 && (
        <li className="obj-pending cq-feed-offer">
          <Globe size={13} />
          <span>{offers.map((o) => `${c.nations.find((n) => n.id === o.from)?.name}提议${o.kind === "ceasefire" ? "停战" : "结盟"}`).join("、")}，到势力与外交里答复</span>
        </li>
      )}
      <li className={playerSiteShare(s, gameState.tiles) >= EARLY_SETTLE_SHARE ? "obj-ok" : "obj-pending"}>
        {playerSiteShare(s, gameState.tiles) >= EARLY_SETTLE_SHARE ? <CheckCircle2 size={13} /> : <Circle size={13} />}
        <span>全图的城 {mine}/{sites.length}（满 {Math.round(EARLY_SETTLE_SHARE * 100)}% 可提前结算）</span>
      </li>
    </ul>
  );
}

export function TacticalFeed({ gameState, onOpenConquest }: TacticalFeedProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { scenario, tiles, units, turn, triggeredEvents, surrenderedUids, heldObjectiveIds } = gameState;
  const player = scenario.playerFaction;
  const keyObjectives = tiles.filter((t) => t.isKeyObjective);

  return (
    <aside className="tactical-feed">
      <div className="feed-section">
        <div className="feed-header feed-header-row">
          <span>{scenario.conquest ? "征服目标" : "战略目标进度"}</span>
          {scenario.conquest && onOpenConquest && (
            <button type="button" className="feed-collapse-btn cq-feed-open" onClick={onOpenConquest} title="各势力实力、宣战、军备升级、战况快报">
              <Globe size={12} />
              <span>势力与外交</span>
            </button>
          )}
          <button
            type="button"
            className="feed-collapse-btn"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "展开战报" : "收起战报"}
          >
            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
        {scenario.conquest ? <ConquestGoals gameState={gameState} /> : <ul className="feed-obj-list">
          {scenario.objectives.length > 0
            ? scenario.objectives.map((obj) => {
                const live = objectiveProgress(obj, scenario, tiles, units, turn, triggeredEvents, surrenderedUids, heldObjectiveIds);
                // 继续作战补次要目标时，主要目标按已完成显示（胜利已锁定，后面丢点也不翻旧账）
                const locked = !!gameState.victoryLock && !obj.optional;
                const p = locked ? { ...live, done: true } : live;
                const count = locked
                  ? "已完成 · 胜利锁定"
                  : obj.type === "survive" && obj.wholeBattle
                    ? p.current ? "守住中" : "已失守"
                    : obj.type === "survive" && obj.untilEventIds?.length
                    ? p.waiting ? "守住中，待剧情推进" : p.current ? "已守住" : "已失守"
                    : obj.type === "survive"
                    ? `${p.current}/${p.total} 回合`
                    : obj.type === "protect" && p.pending
                    ? p.pending >= p.total ? "尚未到场，待剧情推进" : `存活 ${p.current}/${p.total - p.pending}，另有 ${p.pending} 支未到场`
                    : `${obj.type === "eliminate" ? "已歼" : obj.type === "evacuate" ? "已撤出" : obj.type === "protect" ? "存活" : "已控"} ${p.current}/${p.total}${p.waiting ? "，待剧情推进" : ""}`;
                return (
                  <li
                    key={obj.id}
                    className={`${p.done ? "obj-ok" : "obj-pending"}${obj.optional ? " obj-optional" : ""}`}
                  >
                    {p.done ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                    <span>
                      <span className="obj-tag">{objectiveTag(obj, scenario.maxTurns)}</span>
                      {obj.text}（{count}）
                    </span>
                  </li>
                );
              })
            : keyObjectives.map((tile) => {
                const held = tile.owner === player;
                const isShelter = tile.terrain === "shelter";
                return (
                  <li key={`${tile.q},${tile.r}`} className={held ? "obj-ok" : "obj-pending"}>
                    {held ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                    <span>
                      {tile.label}（{isShelter ? (held ? "固守中" : "已失守") : held ? "已攻占" : "敌控"}）
                    </span>
                  </li>
                );
              })}
        </ul>}
      </div>

      {!collapsed && (
        <div className="feed-section">
          <div className="feed-header">
            <ScrollText size={12} />
            <span>战报日志</span>
          </div>
          <div className="feed-log-list">
            {gameState.combatLog.slice(0, 5).map((entry) => (
              <div key={entry.id} className={`feed-log-item tone-${entry.tone}`}>
                <span className="log-turn">T{entry.turn}</span>
                <span>{entry.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

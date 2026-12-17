// 纪年征服局内面板里的国策树：起手一项，左右两条路线二选一，同时推进一项
import { UNIT_DEFS } from "../data/roster";
import { describeFocusEffect, treeOf, type FocusDef } from "../data/conquest/focusTrees";
import { chosenLine, focusBlockReason, focusIncome, focusTurns, specialsOf } from "../engine/conquest/focus";
import { nationOf } from "../engine/conquest/rules";
import type { GameState } from "../engine/gameState";

export function FocusTreeBox({ state, disabled, onStart }: { state: GameState; disabled: boolean; onStart: (id: string) => void }) {
  const s = state.scenario;
  const f = s.playerFaction;
  const me = nationOf(s, f)!;
  const tree = treeOf(f);
  const done = new Set(me.focusDone ?? []);
  const line = chosenLine(me);
  const inc = focusIncome(s, f);
  const specials = specialsOf(s, f);
  const unitName = (id: string) => UNIT_DEFS[id]?.name ?? id;
  const card = (d: FocusDef) => {
    const active = me.focus?.id === d.id;
    const reason = focusBlockReason(s, f, d.id);
    const closed = (d.line === "left" || d.line === "right") && line && line !== d.line;
    const cls = done.has(d.id) ? "done" : active ? "active" : closed ? "closed" : reason ? "locked" : "open";
    return (
      <div key={d.id} className={`cq-focus-card ${cls}`}>
        <div className="cq-focus-name">{d.name}<span className="cq-focus-turns">
          {done.has(d.id) ? "已完成" : active ? `还剩 ${me.focus!.left} 回合` : `${focusTurns(s, f, d)} 回合`}</span></div>
        <div className="cq-focus-desc">{describeFocusEffect(d.effect, unitName)}</div>
        {cls === "open" && (
          <button type="button" className="hud-btn hud-btn-primary" disabled={disabled} onClick={() => onStart(d.id)}>推进</button>
        )}
        {cls === "locked" && !active && !me.focus && <div className="cq-focus-why">{reason}</div>}
      </div>
    );
  };
  const root = tree.focuses.find((d) => d.line === "root")!;
  return (
    <div className="cq-gen-box cq-focus-box">
      <div className="cq-gen-title">
        {me.name}的国策
        <span className="cq-gen-hint">
          {me.focus ? `正在推进「${tree.focuses.find((d) => d.id === me.focus!.id)?.name}」` : "没有在推进的国策，选一项开始"}
          {inc.coins || inc.alloy || inc.tech ? ` · 国策每回合 +${inc.coins} 银币 / +${inc.alloy} 合金 / +${inc.tech} 科技点` : ""}
        </span>
      </div>
      <div className="cq-focus-root">{card(root)}</div>
      <div className="cq-focus-lines">
        {(["left", "right"] as const).map((side) => (
          <div key={side} className={`cq-focus-line ${line && line !== side ? "closed" : ""}`}>
            <div className="cq-focus-line-name">{side === "left" ? tree.leftName : tree.rightName}</div>
            {tree.focuses.filter((d) => d.line === side).map(card)}
          </div>
        ))}
      </div>
      {specials.length > 0 && (
        <div className="cq-note">
          特殊兵种：{specials.map((x) => `${unitName(x.unitId)}（同时最多 ${x.cap} 支${x.locked ? `，${x.locked}` : ""}）`).join("、")}，在城里造兵时选。
        </div>
      )}
      <div className="cq-note">左右两条路线只能走一条；国策只花回合不花钱，同一时间推进一项。电脑势力也在推进自己的国策。</div>
    </div>
  );
}

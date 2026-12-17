import { Crosshair, FastForward, Flag, Undo2 } from "lucide-react";

interface CommandDockProps {
  readyCount: number;
  canUndo: boolean;
  isAiPlaying: boolean;
  endTurnDisabled: boolean;
  onFocusNextReady: () => void;
  onUndo: () => void;
  onSkipAi: () => void;
  onEndTurn: () => void;
  /** 胜利已锁定、继续作战中：随时结算战果 */
  onSettleVictory?: () => void;
}

/** 右下角指令区：一列同宽按钮，自上而下为撤回移动（可撤回时）、待命部队定位、结束回合；敌军回合只留快进按钮 */
export function CommandDock({
  readyCount,
  canUndo,
  isAiPlaying,
  endTurnDisabled,
  onFocusNextReady,
  onUndo,
  onSkipAi,
  onEndTurn,
  onSettleVictory,
}: CommandDockProps) {
  return (
    <div className="command-dock">
      {!isAiPlaying && onSettleVictory && (
        <button type="button" className="dock-steel-btn settle-victory-btn" onClick={onSettleVictory} title="主要目标已完成、胜利已锁定：现在就结算战果">
          <Flag size={16} />
          <span>结算战果</span>
        </button>
      )}
      {!isAiPlaying && canUndo && (
        <button type="button" className="dock-steel-btn" onClick={onUndo} title="撤回上一步未交战的部队机动">
          <Undo2 size={16} />
          <span>撤回移动</span>
        </button>
      )}
      {!isAiPlaying && (
        <button
          type="button"
          className="ready-units-btn"
          onClick={onFocusNextReady}
          disabled={readyCount === 0 || endTurnDisabled}
          title={readyCount > 0 ? "定位一支本回合还能行动的部队，再点跳到下一支" : "本回合部队已全部行动"}
        >
          <Crosshair size={18} />
          <span className="ready-units-label">{readyCount > 0 ? "待命部队" : "全军已行动"}</span>
          {readyCount > 0 && <b className="ready-units-count">{readyCount}</b>}
        </button>
      )}
      {isAiPlaying ? (
        <button type="button" className="end-turn-gold skip-ai" onClick={onSkipAi}>
          <FastForward size={18} />
          <span>快进跳过</span>
        </button>
      ) : (
        <button type="button" className="end-turn-gold" onClick={onEndTurn} disabled={endTurnDisabled}>
          结束回合
        </button>
      )}
    </div>
  );
}

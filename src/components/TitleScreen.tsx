import { useState, type CSSProperties, type FormEvent } from "react";
import {
  Award,
  FlaskConical,
  FolderOpen,
  Globe,
  Medal,
  Play,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { getPortraitPath } from "../assets/assetLoader";
import { GENERAL_DEFS } from "../data/roster";
import { COVER_HEADSET, COVER_LAYOUT, coverArtPath, type CoverCommander } from "../data/titleCover";
import type { BattleSaveSlot } from "../engine/saveSystem";
import { checkTesterPasscode, meritLabel } from "../engine/testerMode";
import type { HqProgression } from "../engine/types";
import { AboutPanel } from "./AboutPanel";

interface TitleScreenProps {
  hqProgression: HqProgression;
  /** 测试者模式是否开着（开着时用的是测试档） */
  testerMode: boolean;
  /** 开或关测试者模式；调用后整页会按另一套存档重新载入 */
  onSwitchTesterMode: (on: boolean) => void;
  latestSave: BattleSaveSlot | null;
  onStartCampaigns: () => void;
  onStartConquest: () => void;
  onOpenHq: () => void;
  onContinueLatest: () => void;
  onOpenSaves: () => void;
  onOpenSettings: () => void;
}

// 火星：位置、大小、速度用下标算出固定的“随机”值，每次打开都一样
const EMBERS = Array.from({ length: 26 }, (_, i) => {
  const r = (k: number) => ((Math.sin((i + 1) * k) + 1) / 2);
  return {
    x: `${(r(12.9898) * 100).toFixed(1)}%`,
    s: `${(2 + r(78.233) * 3.5).toFixed(1)}px`,
    d: `${(7 + r(39.425) * 9).toFixed(1)}s`,
    delay: `${(-r(91.17) * 16).toFixed(1)}s`,
    dx: `${((r(53.7) - 0.5) * 160).toFixed(0)}px`,
  };
});

function CoverPortrait({ c, side, onHeadset }: { c: CoverCommander; side: "left" | "right"; onHeadset?: () => void }) {
  const g = GENERAL_DEFS[c.id];
  const style: CSSProperties = {
    [side]: `calc(var(--u) * ${c.edge})`,
    top: `calc(var(--u) * ${c.top})`,
    width: `calc(var(--u) * ${c.size})`,
  };
  return (
    <figure className={`cover-cmd cover-cmd-${side}${c.front ? " front" : ""}`} style={style}>
      <div className={`cover-cmd-art${c.cutout ? " cutout" : ""}`}>
        <img src={coverArtPath(c, getPortraitPath)} alt={g?.name ?? c.id} draggable={false} />
      </div>
      {onHeadset && c.id === COVER_HEADSET.generalId && (
        <button
          type="button"
          className="cover-headset"
          aria-label="耳麦"
          tabIndex={-1}
          style={{
            left: `${COVER_HEADSET.left}%`,
            top: `${COVER_HEADSET.top}%`,
            width: `${COVER_HEADSET.width}%`,
            height: `${COVER_HEADSET.height}%`,
          }}
          onClick={onHeadset}
        />
      )}
      {c.front && g && (
        <figcaption className="cover-cmd-plate">
          <b>{g.name}</b>
          <span>{g.title}</span>
        </figcaption>
      )}
    </figure>
  );
}

export function TitleScreen({
  hqProgression,
  testerMode,
  onSwitchTesterMode,
  latestSave,
  onStartCampaigns,
  onStartConquest,
  onOpenHq,
  onContinueLatest,
  onOpenSaves,
  onOpenSettings,
}: TitleScreenProps) {
  const layout = COVER_LAYOUT;
  // 点楚光的耳麦弹出的面板：没开时问口令，开着时可以退出
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [denied, setDenied] = useState(false);
  // 标语后面的“关于本作 · 致谢”
  const [aboutOpen, setAboutOpen] = useState(false);
  const openTerminal = () => {
    setAnswer("");
    setDenied(false);
    setTerminalOpen(true);
  };
  const submitAnswer = (e: FormEvent) => {
    e.preventDefault();
    if (checkTesterPasscode(answer)) onSwitchTesterMode(true);
    else setDenied(true);
  };

  return (
    <div className="cover-screen">
      <div className="cover-bg" style={{ backgroundImage: "url('./assets/title_bg.png')" }} />
      <div className="cover-shade" />
      <div className="cover-glow" />
      <div className="cover-embers" aria-hidden>
        {EMBERS.map((e, i) => (
          <span
            key={i}
            className="cover-ember"
            style={{ "--x": e.x, "--s": e.s, "--d": e.d, "--delay": e.delay, "--dx": e.dx } as CSSProperties}
          />
        ))}
      </div>

      <div className="cover-side" aria-label="我方指挥官">
        {layout.allies.map((c) => (
          <CoverPortrait key={c.id} c={c} side="left" onHeadset={openTerminal} />
        ))}
      </div>
      <div className="cover-side" aria-label="敌方指挥官">
        {layout.enemies.map((c) => (
          <CoverPortrait key={c.id} c={c} side="right" />
        ))}
      </div>

      <header className="cover-title">
        <div className="cover-title-en">WASTELAND CONQUEROR</div>
        <h1 className="cover-title-main">废土征服者</h1>
        <div className="cover-title-sub">404 号避难所</div>
      </header>

      <div className="cover-tagline">
        《这游戏也太真实了》同人 · 硬核六角格战棋 · 严格考据原著时间线
        <button type="button" className="cover-about-link" onClick={() => setAboutOpen(true)}>
          关于本作 · 致谢
        </button>
      </div>

      <nav className="cover-menu" aria-label="主菜单">
        <div className="cover-menu-head">
          <span>战区指挥终端</span>
          <span className="cover-merit">
            <Medal size={13} />
            司令部军功 {meritLabel(hqProgression.merit, testerMode)}
          </span>
        </div>

        {testerMode && (
          <button type="button" className="cover-tester-badge" onClick={openTerminal} title="点这里可以退出测试者模式">
            <FlaskConical size={13} />
            测试者模式 · 正在使用测试档
          </button>
        )}

        <button type="button" className="cover-menu-btn primary" onClick={onStartCampaigns}>
          <Play size={18} />
          <div>
            <div className="cover-btn-title">战役模式</div>
            <div className="cover-btn-desc">按原著时间线，一关一关打下去</div>
          </div>
        </button>

        {latestSave && (
          <button type="button" className="cover-menu-btn continue" onClick={onContinueLatest}>
            <RotateCcw size={17} />
            <div>
              <div className="cover-btn-title">继续上次战局</div>
              <div className="cover-btn-desc">
                {latestSave.scenarioTitle} · {latestSave.state.scenario.conquest ? `第 ${latestSave.turn} 回合` : `回合 ${latestSave.turn}/${latestSave.maxTurns}`}（{latestSave.savedAt}）
              </div>
            </div>
          </button>
        )}

        <button type="button" className="cover-menu-btn" onClick={onOpenSaves}>
          <FolderOpen size={17} />
          <div>
            <div className="cover-btn-title">读取 / 管理存档</div>
            <div className="cover-btn-desc">自动存档和手动存档</div>
          </div>
        </button>

        <button type="button" className="cover-menu-btn" onClick={onOpenHq}>
          <Award size={17} />
          <div>
            <div className="cover-btn-title">司令部 · 军功晋升</div>
            <div className="cover-btn-desc">用军功升级兵团、晋升将领</div>
          </div>
        </button>

        <button
          type="button"
          className="cover-menu-btn"
          onClick={onStartConquest}
        >
          <Globe size={17} />
          <div>
            <div className="cover-btn-title">纪年征服模式</div>
            <div className="cover-btn-desc">挑一个年份和势力，在整片行省上自由征战</div>
          </div>
        </button>

        <button type="button" className="cover-menu-btn" onClick={onOpenSettings}>
          <Settings size={17} />
          <div>
            <div className="cover-btn-title">系统设置</div>
            <div className="cover-btn-desc">敌方行动速度、网格和画面选项</div>
          </div>
        </button>
      </nav>

      {terminalOpen && (
        <div className="modal-backdrop" onClick={() => setTerminalOpen(false)}>
          <div className="brief-modal wc4-bevel system-modal tester-terminal" onClick={(e) => e.stopPropagation()}>
            <div className="brief-header">
              <div className="modal-title-row">
                <FlaskConical size={18} className="icon-gold" />
                <div>
                  <div className="brief-kicker">VAULT 404 · ADMINISTRATOR LINK</div>
                  <h2>{testerMode ? "测试者模式已开启" : "管理者通讯频道"}</h2>
                </div>
              </div>
              <button type="button" className="hud-btn" aria-label="关闭" onClick={() => setTerminalOpen(false)}>
                <X size={14} />
              </button>
            </div>

            {testerMode ? (
              <div className="settings-section">
                <p className="tester-terminal-text">
                  现在用的是测试档：全部战役关卡和三档难度都能直接打，将领全部入伍，军功不限。
                </p>
                <p className="tester-terminal-text">
                  你的正式存档没有动。退出后回到正式存档，测试档也会留着，下次进来接着用。
                </p>
                <div className="tester-terminal-actions">
                  <button type="button" className="hud-btn" onClick={() => setTerminalOpen(false)}>
                    继续测试
                  </button>
                  <button type="button" className="hud-btn hud-btn-primary" onClick={() => onSwitchTesterMode(false)}>
                    退出测试者模式
                  </button>
                </div>
              </div>
            ) : (
              <form className="settings-section" onSubmit={submitAnswer}>
                <label className="tester-terminal-question" htmlFor="tester-answer">
                  这是第几次避难所重启？
                </label>
                <input
                  id="tester-answer"
                  className={`tester-terminal-input${denied ? " denied" : ""}`}
                  inputMode="numeric"
                  autoComplete="off"
                  autoFocus
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    setDenied(false);
                  }}
                />
                <div className="tester-terminal-hint" role="status">
                  {denied ? "记录对不上，频道没有回应。" : "\u00a0"}
                </div>
                <div className="tester-terminal-actions">
                  <button type="button" className="hud-btn" onClick={() => setTerminalOpen(false)}>
                    取消
                  </button>
                  <button type="submit" className="hud-btn hud-btn-primary" disabled={!answer.trim()}>
                    确认
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}
    </div>
  );
}

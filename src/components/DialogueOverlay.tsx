import { useEffect, useRef } from "react";
import { PortraitImage } from "./PortraitImage";
import type { ScenarioDialogueLine } from "../engine/types";

interface DialogueOverlayProps {
  lines: ScenarioDialogueLine[];
  animated: boolean;
  onDismiss: () => void;
}

/**
 * 剧情通讯（对标世界征服者4）：左下大立绘、名字在立绘下方，台词在底部通栏字幕条正中。
 * 出现时盖住整个战场，点任意处或按空格 / 回车看下一条。
 */
export function DialogueOverlay({ lines, animated, onDismiss }: DialogueOverlayProps) {
  const current = lines[0];
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const stageRef = useRef<HTMLDivElement>(null);
  const open = !!current;

  useEffect(() => {
    if (!open) return;
    // 弹出时把键盘焦点收进来，背后的按钮不会被空格 / 回车误触
    stageRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (e.repeat) return; // 按住不放只推进一条
      dismissRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!current) return null;
  const rest = lines.length - 1;
  // 字幕条只在通讯开始时滑入一次；换下一条时只换立绘和台词
  const lineKey = `${lines.length}|${current.speaker}|${current.text}`;

  return (
    <div
      ref={stageRef}
      className={`dialogue-stage${animated ? "" : " no-anim"}`}
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-label={`${current.speaker}的通讯`}
      tabIndex={-1}
    >
      <div className={`dialogue-bar${current.portraitId ? "" : " no-figure"}`}>
        {current.portraitId && (
          <div className="dialogue-figure" key={`f${lineKey}`}>
            <PortraitImage portraitId={current.portraitId} name={current.speaker} className="dialogue-figure-img" />
          </div>
        )}
        <div className="dialogue-name">{current.speaker}</div>
        <p className="dialogue-line" key={`t${lineKey}`}>
          {current.text}
        </p>
        <div className="dialogue-next">{rest > 0 ? `点击继续 · 还有 ${rest} 条` : "点击继续"}</div>
      </div>
    </div>
  );
}

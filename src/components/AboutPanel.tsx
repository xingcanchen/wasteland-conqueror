import { useEffect, useRef } from "react";
import { Info, X } from "lucide-react";
import { ABOUT_SECTIONS, GAME_VERSION, REPO_URL } from "../data/about";

/** 封面上“关于本作 · 致谢”打开的面板：同人声明、地图作者、制作分工、素材来源和联系方式 */
export function AboutPanel({ onClose }: { onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null);
  // Esc 关闭；Tab 只在面板里转（不然能用键盘点到背后封面的菜单）
  useEffect(() => {
    boxRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key !== "Tab" || !boxRef.current) return;
      const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>("button, a[href], [tabindex]:not([tabindex='-1'])"));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      const inside = boxRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={boxRef}
        className="brief-modal wc4-bevel system-modal about-modal"
        role="dialog"
        aria-label="关于本作 · 致谢"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="brief-header">
          <div className="modal-title-row">
            <Info size={18} className="icon-gold" />
            <div>
              <div className="brief-kicker">WASTELAND CONQUEROR · v{GAME_VERSION}</div>
              <h2>关于本作 · 致谢</h2>
            </div>
          </div>
          <button type="button" className="hud-btn" aria-label="关闭" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="about-body">
          {ABOUT_SECTIONS.map((s) => (
            <section key={s.title} className="settings-section">
              <div className="settings-label">{s.title}</div>
              {s.lines.map((line) => (
                <p key={line} className="about-text">
                  {line}
                </p>
              ))}
            </section>
          ))}
          <section className="settings-section">
            <div className="settings-label">免费分享 · 联系</div>
            <p className="about-text">本作免费分享，禁止倒卖或收费转载。如有不妥，请在 GitHub Issues 联系，会及时下架。</p>
            <a className="about-link" href={REPO_URL} target="_blank" rel="noreferrer">
              {REPO_URL}
            </a>
            <p className="about-version">版本 v{GAME_VERSION}</p>
          </section>
        </div>
      </div>
    </div>
  );
}

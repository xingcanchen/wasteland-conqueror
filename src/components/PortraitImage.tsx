import { useState } from "react";
import { getPortraitPath } from "../assets/assetLoader";

interface PortraitImageProps {
  portraitId: string;
  name: string;
  className?: string;
  title?: string;
}

/**
 * 统一将领立绘组件：若本地 ComfyUI 尚未生成该新增将领的立绘 PNG，
 * 自动平滑降级为 Style A 暗钢军事单字勋章头像，避免出现裂图图标。
 */
export function PortraitImage({ portraitId, name, className, title }: PortraitImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const initial = name.replace(/[“”"·]/g, "").slice(0, 1) || "?";
    return (
      <div
        className={`portrait-fallback-badge ${className ?? ""}`}
        title={title ?? `${name}（立绘待 ComfyUI 补绘）`}
      >
        <span>{initial}</span>
      </div>
    );
  }

  return (
    <img
      src={getPortraitPath(portraitId)}
      alt={name}
      title={title}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

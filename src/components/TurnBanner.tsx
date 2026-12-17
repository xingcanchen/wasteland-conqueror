interface TurnBannerProps {
  title: string;
  subtitle: string;
  tone: "alliance" | "enemy" | "allies";
}

export function TurnBanner({ title, subtitle, tone }: TurnBannerProps) {
  return (
    <div className={`turn-banner-overlay tone-${tone}`}>
      <div className="turn-banner-bar">
        <div className="turn-banner-accent" />
        <div className="turn-banner-text">
          <div className="turn-banner-title">{title}</div>
          <div className="turn-banner-sub">{subtitle}</div>
        </div>
        <div className="turn-banner-accent" />
      </div>
    </div>
  );
}

import { doctrineScale } from "../engine/passives";
// 兵种标签、将领擅长兵种、带等级的技能列表：司令部、出征选将、战场信息共用
import { Crosshair, Footprints, Plane, Ship, Truck } from "lucide-react";
import { BRANCH_LABELS, generalAptitudes, isAntiAir, skillScale, unitBranch } from "../engine/branches";
import type { GeneralDef, UnitBranch, UnitDef } from "../engine/types";

const BRANCH_ICONS: Record<UnitBranch, typeof Footprints> = {
  infantry: Footprints,
  armor: Truck,
  artillery: Crosshair,
  naval: Ship,
  air: Plane,
};

export function BranchIcon({ branch, size = 12 }: { branch: UnitBranch; size?: number }) {
  const Icon = BRANCH_ICONS[branch];
  return <Icon size={size} aria-hidden="true" />;
}

/** 部队的兵种标签：图标 + 名字；防空单位加“防空”小标签 */
export function UnitBranchBadge({ def }: { def: Pick<UnitDef, "id" | "category"> }) {
  const branch = unitBranch(def);
  return (
    <span className={`branch-badge branch-${branch}`} title={`兵种：${BRANCH_LABELS[branch]}${isAntiAir(def) ? "（防空）" : ""}`}>
      <BranchIcon branch={branch} />
      <span>{BRANCH_LABELS[branch]}</span>
      {isAntiAir(def) && <span className="branch-aa">防空</span>}
    </span>
  );
}

/** 将领擅长兵种：例“步兵 ★5” */
export function AptitudeChips({ gen }: { gen: GeneralDef }) {
  return (
    <span className="aptitude-chips">
      <span className="aptitude-label">擅长</span>
      {generalAptitudes(gen).map((a) => (
        <span key={a.branch} className={`branch-badge branch-${a.branch}`}>
          <BranchIcon branch={a.branch} />
          <span>
            {BRANCH_LABELS[a.branch]} ★{a.stars}
          </span>
        </span>
      ))}
    </span>
  );
}

/** 技能百分比按等级放大后的说明：把“+30%”这类数字换成当前等级的值；“生命低于55%”这类触发门槛不随等级变 */
export function scaledSummary(summary: string, level: number, doctrine = false): string {
  if (level <= 1) return summary;
  const k = doctrine ? doctrineScale(level) : skillScale(level);
  // 与战斗提示一致取整
  return summary.replace(/(低于|高于|不足|超过|每升一级攻击\+|固定降低)?(\d+)(%|个百分点)/g, (all, gate: string | undefined, n: string, suffix: string) =>
    gate ? all : `${Math.round(Number(n) * k)}${suffix}`);
}

/** 技能列表：等级、生效兵种、按等级换算的数值 */
export function SkillList({ gen, level = 1, unitDef }: { gen: GeneralDef; level?: number; unitDef?: Pick<UnitDef, "id" | "category"> }) {
  return (
    <ul className="skill-list">
      {gen.skills.map((s) => {
        const off = unitDef && s.branches && !s.branches.includes(unitBranch(unitDef));
        return (
          <li key={s.id} className={off ? "skill-off" : ""}>
            <span className="skill-name">
              {s.name}
              <span className="skill-lv">Lv.{level}</span>
            </span>
            <span className="skill-scope">{s.branches ? s.branches.map((b) => BRANCH_LABELS[b]).join("、") : "全兵种"}</span>
            <span className="skill-summary">{scaledSummary(s.summary, level, !!s.effects)}</span>
            {off && <span className="skill-off-note">带{BRANCH_LABELS[unitBranch(unitDef!)]}不生效</span>}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * 地块工事（战壕、碉堡、补给站）的地图贴图：本地 ComfyUI 出图后由 tools/cut_sprites.py 切成贴图集。
 * 外观定为沙袋土木（沙袋垒边、原木顶、土坑）。补给站直接用城市里现成的物资堆贴图（b_depot）。
 */
import type { StructureKind } from "../engine/types";

export interface StructureSprite {
  atlas: string;
  /** 可选的帧号（按格子坐标挑一帧，同一格每次画出来都一样） */
  frames: number[];
  /** 在地图上的宽度（地图单位；六角格外接圆半径 46） */
  width: number;
}

export function structureSprites(kind: StructureKind): StructureSprite {
  if (kind === "depot") return { atlas: "b_depot", frames: [0, 1, 2, 5, 6, 7, 8], width: 15 };
  if (kind === "trench") return { atlas: "s_trench", frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], width: 34 };
  return { atlas: "s_bunker", frames: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11], width: 27 };
}

export const STRUCTURE_ATLASES = ["s_trench", "s_bunker"];

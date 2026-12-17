// 测试里用到的 node:fs 最小声明（项目没装 @types/node）
declare module "node:fs" {
  export function existsSync(path: string): boolean;
  export function writeFileSync(path: string, data: string, encoding?: string): void;
  export function readFileSync(path: string, encoding: string): string;
  /** 不给编码时读出原始字节（只用到读字节） */
  export function readFileSync(path: string): Uint8Array;
  export function readdirSync(path: string, options: { withFileTypes: true }): Array<{ name: string; isDirectory(): boolean }>;
}

// 难度模拟读 SIM_STAGES 用；只声明模块，不往浏览器代码里放全局 process
declare module "node:process" {
  export const env: Record<string, string | undefined>;
}

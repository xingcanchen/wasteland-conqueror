// 打包桌面版：先 npm run build 出 dist，再把 dist + 外壳装进 Electron，输出到 release/
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { packager } from "@electron/packager";

const [out] = await packager({
  dir: ".",
  out: "release",
  overwrite: true,
  platform: "win32",
  arch: "x64",
  name: "WastelandConqueror",
  executableName: "废土征服者",
  icon: "desktop/icon.ico",
  appCopyright: "同人作品，非商业",
  win32metadata: { ProductName: "废土征服者：404号避难所", FileDescription: "废土征服者：404号避难所", CompanyName: "同人" },
  asar: false,
  prune: false,
  // 只带游戏本体（dist）、外壳（desktop）和 package.json，源码、工具、node_modules 都不带
  ignore: (p) => p !== "" && !/^\/(dist|desktop|package\.json)(\/|$)/.test(p.split(String.fromCharCode(92)).join("/")),
});
// 界面语言包只留中文和英文（其余五十多种没用，省下约 45MB）
const KEEP_LOCALES = new Set(["zh-CN.pak", "zh-TW.pak", "en-US.pak"]);
const locales = join(out, "locales");
for (const f of readdirSync(locales)) if (!KEEP_LOCALES.has(f)) rmSync(join(locales, f));
console.log(out);

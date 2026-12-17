// 桌面版外壳：把打包好的网页游戏（dist）装进一个独立窗口，双击 exe 就能玩，不用开浏览器、不用开开发服务器。
const { app, BrowserWindow, Menu, net, protocol, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DIST = path.join(__dirname, "..", "dist");

/** 这个文件夹能不能写（解压到“Program Files”这类地方时写不进去） */
function writable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, ".write-test");
    fs.writeFileSync(probe, "");
    fs.rmSync(probe);
    return true;
  } catch {
    return false;
  }
}

// 存档放在游戏文件夹里的 userdata（不放系统 AppData）：整个文件夹拷走，存档跟着走。
// 游戏文件夹写不进去时，退回系统默认位置（%APPDATA%\WastelandConqueror），存档照样能存。
const DATA =
  process.env.WC404_USER_DATA ||
  (app.isPackaged ? path.join(path.dirname(process.execPath), "userdata") : path.join(__dirname, "..", ".desktop-data"));
app.setPath("userData", process.env.WC404_USER_DATA || writable(DATA) ? DATA : path.join(app.getPath("appData"), "WastelandConqueror"));

// 游戏页面走 app://game/ 这个固定地址：存档按地址分开存，地址不变存档就一直在
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } },
]);
// 老显卡也用显卡画图
app.commandLine.appendSwitch("ignore-gpu-blocklist");

// 只开一个窗口：两个窗口同时写存档会互相覆盖
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;
  app.on("second-instance", () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    protocol.handle("app", (req) => {
      const { pathname } = new URL(req.url);
      const rel = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
      const file = path.join(DIST, rel);
      if (path.relative(DIST, file).startsWith("..")) return new Response("Not found", { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });

    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1600,
      height: 900,
      minWidth: 1280,
      minHeight: 720,
      show: false,
      backgroundColor: "#0b0d10",
      title: "废土征服者：404号避难所",
      icon: path.join(__dirname, "icon.ico"),
      webPreferences: {
        // 切到别的窗口时游戏照常走（电脑回合不暂停）
        backgroundThrottling: false,
        spellcheck: false,
      },
    });
    win.once("ready-to-show", () => {
      // 自动测试时（WC404_TEST）不抢焦点、不铺满屏幕
      if (process.env.WC404_TEST) return win.showInactive();
      win.maximize();
      win.show();
    });
    // F11 或 Alt+回车：全屏 / 退出全屏
    win.webContents.on("before-input-event", (e, input) => {
      if (input.type !== "keyDown") return;
      if (input.key === "F11" || (input.alt && input.key === "Enter")) {
        win.setFullScreen(!win.isFullScreen());
        e.preventDefault();
      }
    });
    // 外部链接交给系统浏览器，游戏窗口不跳走
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e, url) => {
      if (!url.startsWith("app://")) e.preventDefault();
    });
    win.on("closed", () => (win = null));
    win.loadURL("app://game/index.html");
  });

  app.on("window-all-closed", () => app.quit());
}

const { app, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");

const userDataDir = app.getPath("userData");
const targetDb = path.join(userDataDir, "clothing-pos.db");
const templateDb = path.join(__dirname, "backend", "prisma", "dev.db");

if (!fs.existsSync(targetDb) && fs.existsSync(templateDb)) {
fs.copyFileSync(templateDb, targetDb);
}

process.env.DATABASE_URL = "file:" + targetDb;
try {
require("./backend/src/server.js");
} catch (err) {
console.error("Backend start error:", err);
}

const distDir = path.join(__dirname, "frontend", "dist");
const mimeTypes = {
".html": "text/html; charset=utf-8",
".js": "application/javascript; charset=utf-8",
".css": "text/css; charset=utf-8",
".svg": "image/svg+xml",
".png": "image/png",
".json": "application/json"
};

const staticServer = http.createServer((req, res) => {
const cleanUrl = (req.url || "/").split("?")[0];
let filePath = path.join(distDir, cleanUrl === "/" ? "index.html" : cleanUrl);
if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
filePath = path.join(distDir, "index.html");
}
const ext = path.extname(filePath);
res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
fs.createReadStream(filePath).pipe(res);
});

staticServer.listen(5179, "127.0.0.1");

function createWindow() {
const win = new BrowserWindow({
width: 1366,
height: 860,
title: "Clothing POS",
webPreferences: { nodeIntegration: false, contextIsolation: true }
});
win.loadURL("http://127.0.0.1:5179");
win.webContents.on("did-fail-load", () => win.webContents.openDevTools());
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => {
staticServer.close();
if (process.platform !== "darwin") app.quit();
});

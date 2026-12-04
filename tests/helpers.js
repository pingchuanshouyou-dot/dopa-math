// テストの共通部品：テスト用にビルドしたもの（dist-test。npm run test:e2e が作る）を小さなサーバーで配信して、
// スマホサイズのブラウザで開く
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..", "dist-test");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };

// GitHub Pages と同じように http で配信する
// root: 配信するフォルダ（ふだんは dist-test。更新のテストでは途中で中身を入れかえる）
function serve(root = ROOT) {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.join(root, p.endsWith("/") ? p + "index.html" : p);
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, "127.0.0.1", () => ok({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

// mode: "local"（端末に保存。いまはこれだけ）
async function open(mode = "local", opts = {}) {
  if (!fs.existsSync(path.join(ROOT, "index.html"))) throw new Error("dist-test がありません。npm run test:e2e で動かしてください");
  const { server, url } = await serve(opts.root);
  const browser = await chromium.launch();
  // Service Worker（オフライン用）は、ふだんのテストでは止めておく（テストどうしでキャッシュが残らないように）。
  // pwa.test.js のように確かめたいときは context: { serviceWorkers: "allow" } を渡す
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: "block", ...opts.context });
  if (opts.init) await ctx.addInitScript(opts.init);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !/auth\/|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.on("dialog", d => d.accept());
  await page.goto(url + (opts.path || ""));  // path: "plus/" ならドパマス＋を開く
  // 保存先の準備ができて、オープニングのボタンが出るまで待つ
  await page.waitForFunction(() => window.__dmReg && document.querySelector("#opLoad").hidden, null, { timeout: 5000 });

  // ページの中で f を動かす。f の中では、ゲームの変数や関数（q・running・startStage など）をそのまま読み書きできる。
  // テスト用ビルドが登録した窓口（__dmReg。vite.config.mjs）をまとめた dm を with で開いてから f を呼ぶ
  const ev = (f, a) => page.evaluate(`(()=>{
    if (!window.dm) { const d = {}; for (const r of window.__dmReg) Object.defineProperties(d, Object.getOwnPropertyDescriptors(r)); window.dm = d; }
    with (window.dm) { return (${f.toString()})(${a === undefined ? "" : JSON.stringify(a)}); }
  })()`);
  const key = k => page.click(`.key[data-k="${k}"]`);
  const t = {
    page, ev, key, errors, mode,
    // 正解を打つ。wait はステージが次へ進むのを待つ時間
    async solve(wait = 200) { const a = await ev(() => String(q.ans)); for (const ch of a) await key(ch); await page.waitForTimeout(wait); },
    // 1文字目からまちがえる
    async wrong() { const a = await ev(() => String(q.ans)); await key(a[0] === "-" ? "1" : "-"); },
    // まちがえて、解説を読んで「次へ」（ハートは減らない。次の問題へ進む）
    async oops() { await t.wrong(); await page.waitForTimeout(350); await page.click("#xpNext"); await page.waitForTimeout(200); },
    async register(name = "テスト") {
      await page.click("#goReg"); await page.fill("#aName", name);
      await page.click("#aGo");
      await page.waitForTimeout(400);
    },
    // ステージを最後まで正解で進める
    async clearAll() { while (await ev(() => running)) await t.solve(); await page.waitForTimeout(300); },
    visible: () => ev(() => [...document.querySelectorAll(".ov")].filter(o => !o.hidden).map(o => o.id).join(",")),
    async close() { await browser.close(); server.close(); }
  };
  return t;
}

module.exports = { open, serve, ROOT };

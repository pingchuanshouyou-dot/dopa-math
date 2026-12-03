// ホーム画面に追加（PWA）：manifest・アイコン・オフライン（Service Worker）・更新のお知らせ・iPhone の案内・Android のボタン
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { open, ROOT } = require("../helpers");

const SW = { context: { serviceWorkers: "allow" } };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
// PNG の幅と高さ（ファイルの先頭に書いてある）
const pngSize = b => [b.readUInt32BE(16), b.readUInt32BE(20)];
// Service Worker が入って、このページを受け持つまで待つ
const ready = p => p.page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated", null, { timeout: 15000 });
const version = p => p.page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith("dopamath:")).map(k => k.split(":").pop()));
// dist-test をまるごと別の場所に写す（更新のテストで中身を書きかえるため）
function copyDist() {
  const to = fs.mkdtempSync(path.join(os.tmpdir(), "dopamath-pwa-"));
  fs.cpSync(ROOT, to, { recursive: true });
  return to;
}

exports.modes = ["local"];
exports.tests = [
  { name: "manifest：名前・短い名前・日本語・standalone・テーマ色・背景色・アイコン（192・512・maskable）", fn: async t => {
    for (const [dir, name] of [["", "ドパマス"], ["plus/", "ドパマス＋"]]) {
      await t.page.goto(new URL(dir, t.page.url()).href);
      const href = await t.page.$eval('link[rel="manifest"]', l => l.href);
      const r = await t.page.request.get(href);
      assert.ok(r.ok());
      assert.match(r.headers()["content-type"], /manifest\+json/);
      const m = await r.json();
      assert.strictEqual(m.name, name); assert.strictEqual(m.short_name, name);
      assert.strictEqual(m.lang, "ja"); assert.strictEqual(m.display, "standalone");
      assert.strictEqual(m.start_url, "./"); assert.strictEqual(m.scope, "./");
      assert.match(m.theme_color, /^#[0-9a-f]{6}$/); assert.match(m.background_color, /^#[0-9a-f]{6}$/);
      const want = [["192x192", "any"], ["512x512", "any"], ["192x192", "maskable"], ["512x512", "maskable"]];
      for (const [sizes, purpose] of want) {
        const i = m.icons.find(x => x.sizes === sizes && x.purpose === purpose);
        assert.ok(i, `${dir} ${sizes} ${purpose}`);
        const png = await t.page.request.get(new URL(i.src, href).href);
        assert.strictEqual(png.headers()["content-type"], "image/png");
        assert.deepStrictEqual(pngSize(await png.body()), sizes.split("x").map(Number));
      }
      // iPhone 向け
      const touch = await t.page.request.get(await t.page.$eval('link[rel="apple-touch-icon"]', l => l.href));
      assert.deepStrictEqual(pngSize(await touch.body()), [180, 180]);
      assert.strictEqual(await t.page.getAttribute('meta[name="apple-mobile-web-app-capable"]', "content"), "yes");
      assert.ok(await t.page.getAttribute('meta[name="apple-mobile-web-app-status-bar-style"]', "content"));
      assert.strictEqual(await t.page.getAttribute('meta[name="apple-mobile-web-app-title"]', "content"), name);
      assert.ok(await t.page.locator('meta[name="theme-color"]').count());
    }
  }},
  { name: "オフラインでも遊べる（ドパマス・ドパマス＋・保護者向けページ）", fn: async t => {
    const p = await open("local", SW);
    try {
      await ready(p);
      assert.strictEqual((await version(p)).length, 1);
      await p.page.context().setOffline(true);
      // 通信できない状態で開き直す
      await p.page.reload(); await p.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
      await p.register("まひろ");
      await p.page.click('.node[data-s="0"]'); await p.page.click("#shGo"); await p.page.waitForTimeout(200);
      await p.clearAll();
      assert.ok(await p.page.isVisible("#res"));
      const base = new URL("./", p.page.url()).href;
      await p.page.goto(base + "plus/"); await p.page.waitForFunction(() => document.querySelector("#opLoad")?.hidden);
      assert.ok(await p.page.isVisible("#goReg"));
      await p.page.goto(base + "parents.html");
      assert.strictEqual(await p.page.title(), "保護者の方へ｜ドパマス");
      // 「?」付きの URL で開いても、入れておいたもので開ける
      await p.page.goto(base + "?from=home"); await p.page.waitForFunction(() => document.querySelector("#opLoad")?.hidden);
      if (p.errors.length) throw new Error(p.errors.join(" / "));
    } finally { await p.close(); }
  }},
  { name: "新しいバージョン：画面の下に「新しいバージョンがあります。更新」。押すと入れ替わる", fn: async t => {
    const root = copyDist();
    const p = await open("local", { ...SW, root });
    try {
      await ready(p);
      const [v1] = await version(p);
      assert.ok(!(await p.page.isVisible("#upd")), "はじめて入れたときは出さない");
      // 新しい版を出す（sw.js の版の番号が変わる）
      const f = path.join(root, "sw.js");
      fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/const VERSION = "\w+";/, 'const VERSION = "0123456789ab";'));
      await p.page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      await p.page.waitForSelector("#upd:not([hidden])", { timeout: 10000 });
      assert.strictEqual((await p.page.textContent("#upd")).trim(), "新しいバージョンがあります。更新");
      assert.strictEqual(await p.page.getAttribute("#upd", "role"), "status");
      await Promise.all([p.page.waitForEvent("load"), p.page.click("#updGo")]);
      await ready(p);
      assert.deepStrictEqual(await version(p), ["0123456789ab"], `古い版（${v1}）が消えて、新しい版だけになる`);
      assert.ok(!(await p.page.isVisible("#upd")));
    } finally { await p.close(); fs.rmSync(root, { recursive: true, force: true }); }
  }},
  { name: "新しいバージョン：「更新」を押さなくても、次に起動したときに入れ替わる", fn: async t => {
    const root = copyDist();
    const p = await open("local", { ...SW, root });
    try {
      await ready(p);
      const f = path.join(root, "sw.js");
      fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/const VERSION = "\w+";/, 'const VERSION = "ba9876543210";'));
      await p.page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      await p.page.waitForSelector("#upd:not([hidden])", { timeout: 10000 });
      // 押さずに開き直す（次の起動）→ 入れ替わって、もう一度読み込む
      await p.page.reload();
      await p.page.waitForFunction(async () => (await caches.keys()).some(k => k.endsWith(":ba9876543210")) && !(await navigator.serviceWorker.getRegistration()).waiting, null, { timeout: 15000 });
      await p.page.waitForLoadState("load"); await ready(p);
      assert.deepStrictEqual(await version(p), ["ba9876543210"]);
    } finally { await p.close(); fs.rmSync(root, { recursive: true, force: true }); }
  }},
  { name: "更新のお知らせは、ステージの途中では出さず、終わってから出す", fn: async t => {
    await t.register("まひろ");
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    await t.ev(() => offer({ waiting: null }));
    await t.page.waitForTimeout(2500);
    assert.ok(!(await t.page.isVisible("#upd")), "ステージの途中で出た");
    await t.clearAll();
    await t.page.waitForSelector("#upd:not([hidden])", { timeout: 4000 });
  }},
  { name: "iPhone の Safari：はじめてのときだけ「共有 → ホーム画面に追加」の案内を出す", fn: async t => {
    const p = await open("local", { context: { userAgent: IPHONE, isMobile: true, hasTouch: true } });
    try {
      await p.page.waitForSelector("#iosg:not([hidden])");
      const txt = await p.page.textContent("#iosg");
      for (const w of ["ホーム画面に追加しよう", "共有ボタン", "「ホーム画面に追加」", "「追加」"]) assert.ok(txt.includes(w), w);
      assert.strictEqual(await p.page.locator("#iosg li > svg").count(), 3, "3つの絵");
      assert.strictEqual(await p.page.getAttribute("#iosg", "aria-modal"), "true");
      assert.strictEqual(await p.page.evaluate(() => document.activeElement.id), "iosgOk");
      assert.ok(await p.page.evaluate(() => document.querySelector("#open").inert), "うしろは押せない");
      // 案内の全体が画面の中に入っている（せり上がりが終わってから測る）
      await p.page.waitForTimeout(500);
      const box = await p.page.locator("#iosg").boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= 667 + 1, JSON.stringify(box));
      await p.page.click("#iosgOk");
      assert.ok(!(await p.page.isVisible("#iosg")));
      assert.ok(!(await p.page.evaluate(() => document.querySelector("#open").inert)));
      await p.page.reload(); await p.page.waitForFunction(() => document.querySelector("#opLoad").hidden); await p.page.waitForTimeout(300);
      assert.ok(!(await p.page.isVisible("#iosg")), "2回目は出さない");
    } finally { await p.close(); }
  }},
  { name: "iPhone の案内は Esc でも閉じる。Safari 以外・ホーム画面から開いたときは出さない", fn: async t => {
    const p = await open("local", { context: { userAgent: IPHONE, isMobile: true, hasTouch: true } });
    try {
      await p.page.waitForSelector("#iosg:not([hidden])");
      await p.page.keyboard.press("Escape");
      assert.ok(!(await p.page.isVisible("#iosg")));
    } finally { await p.close(); }
    const r = await t.ev(ua => [
      iosSafari(ua.iphone, 5), iosSafari(ua.ipad, 5), iosSafari(ua.mac, 0),
      iosSafari(ua.chrome, 5), iosSafari(ua.line, 5), iosSafari(ua.android, 5)
    ], {
      iphone: IPHONE,
      ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
      mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
      chrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0 Mobile/15E148 Safari/604.1",
      line: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.0.0",
      android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Mobile Safari/537.36"
    });
    assert.deepStrictEqual(r, [true, true, false, false, false, false]);
    // ホーム画面から開いたとき（standalone）は出さない
    const q = await open("local", { context: { userAgent: IPHONE, isMobile: true, hasTouch: true }, init: "Object.defineProperty(navigator,'standalone',{value:true})" });
    try { await q.page.waitForTimeout(300); assert.ok(!(await q.page.isVisible("#iosg"))); } finally { await q.close(); }
  }},
  { name: "Android：beforeinstallprompt が来たら「ホーム画面に追加」ボタン。押すとブラウザの追加の画面を出す", fn: async t => {
    assert.ok(!(await t.page.isVisible("#a2hs")), "ふだんは出さない");
    assert.ok(!(await t.page.isVisible("#iosg")), "iPhone 以外では案内を出さない");
    const prevented = await t.page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; return Promise.resolve(); };
      e.userChoice = Promise.resolve({ outcome: "accepted" });
      dispatchEvent(e); return e.defaultPrevented;
    });
    assert.ok(prevented, "ブラウザの自動のお知らせは止めて、ボタンから出す");
    await t.page.waitForSelector("#a2hs:not([hidden])");
    assert.strictEqual((await t.page.textContent("#a2hs")).trim(), "📲 ホーム画面に追加");
    await t.page.click("#a2hs"); await t.page.waitForTimeout(100);
    assert.strictEqual(await t.page.evaluate(() => window.__prompted), 1);
    assert.ok(!(await t.page.isVisible("#a2hs")), "1回使ったら消える");
  }}
];

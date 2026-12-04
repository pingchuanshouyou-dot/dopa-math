// 子ども向けの安全：外と通信しないこと（ネットワークのログで確かめる）・Content-Security-Policy・保護者向けページ
const assert = require("assert");
const { open } = require("../helpers");

// CSP に止められたものを記録する（ページを移るたびに入る）
const WATCH = `document.addEventListener("securitypolicyviolation", e => (window.__csp = window.__csp || []).push(e.violatedDirective + " " + e.blockedURI));`;
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'none'; font-src 'self'; media-src 'self'; manifest-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'self'; base-uri 'self'; form-action 'none'";

// ブラウザ全体（ポップアップも）のリクエストを記録する。
//   log：ブラウザが出そうとしたリクエスト全部（CSP で止められたものも入る。止められたものは failure が "csp"）
//   sent：外へ出ていこうとしたリクエスト（ネットワークの手前で受け取って、念のため止める）
async function netlog(t) {
  const ctx = t.page.context(), origin = new URL(t.page.url()).origin, log = [], sent = [];
  const out = u => !u.startsWith(origin) && !u.startsWith("data:");
  ctx.on("request", r => log.push({ url: r.url(), type: r.resourceType(), r }));
  await ctx.route(u => out(u.href), r => { sent.push(r.request().url()); r.abort(); });
  return { log, origin, sent, external: () => log.filter(x => out(x.url)).map(x => ({ url: x.url, failure: x.r.failure()?.errorText ?? null })) };
}
const cspHits = t => t.page.evaluate(() => window.__csp || []);

exports.modes = ["local"];
exports.tests = [
  { name: "ひととおり遊んで、外へのリクエストが0件（ドパマス・ドパマス＋・保護者向けページ）", fn: async t => {
    const p = await open("local", { init: WATCH });
    try {
      const n = await netlog(p);
      await p.page.reload(); await p.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
      await p.register("まひろ");
      // メニュー・記録・着せ替え・保護者メニュー
      await p.page.click("#who"); await p.page.click("#mRec"); await p.page.waitForTimeout(100);
      await p.ev(() => goMap()); await p.page.click("#who"); await p.page.click("#mSkin"); await p.page.click("#skinX");
      await p.page.click("#who"); await p.page.click("#mParent"); await p.page.fill("#gateA", "1980"); await p.page.click("#gateGo").catch(() => p.page.press("#gateA", "Enter"));
      await p.page.waitForTimeout(100); await p.ev(() => goMap());
      // 遊ぶ：正解・まちがい（解説）・ボス・結果・今日の学習レポート
      await p.page.click('.node[data-s="0"]'); await p.page.click("#shGo"); await p.page.waitForTimeout(200);
      await p.solve(170); await p.oops();
      await p.clearAll();
      assert.ok(await p.page.isVisible("#day"));
      // 学習レポートを送る：共有機能がないときは LINE へのリンク（a 要素）で移るだけ。ページの中から通信はしない
      await p.page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__go = []; HTMLAnchorElement.prototype.click = function () { window.__go.push({ href: this.href, target: this.target, rel: this.rel }); }; });
      await p.page.click("#share"); await p.page.click("#shrGo"); await p.page.waitForTimeout(100);
      const go = await p.page.evaluate(() => window.__go);
      assert.strictEqual(go.length, 1);
      assert.match(go[0].href, /^https:\/\/line\.me\/R\/msg\/text\/\?/);
      assert.strictEqual(go[0].target, "_blank"); assert.match(go[0].rel, /noopener/);
      await p.page.click("#shrX");
      await p.ev(() => startStage(0, 3)); await p.page.waitForTimeout(600);
      while (await p.ev(() => running && hp > 0)) await p.solve(170);
      await p.page.waitForTimeout(1200);
      assert.deepStrictEqual(await cspHits(p), [], "CSP に止められたものがある");
      // 保護者向けページ
      await p.page.click("#toMap").catch(() => {}); await p.ev(() => screen("open"));
      await p.page.click("#toParents"); await p.page.waitForLoadState("load");
      for (const f of ["privacy.html", "terms.html", "parents.html"]) { await p.page.click(`a[href="${f}"]`); await p.page.waitForLoadState("load"); assert.deepStrictEqual(await cspHits(p), [], f); }
      // ドパマス＋
      await p.page.goto(n.origin + "/plus/"); await p.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
      await p.register("まひろ");
      await p.page.click('.node[data-s="0"]'); await p.page.click("#shGo"); await p.page.waitForTimeout(200);
      await p.solve(170); await p.oops(); await p.clearAll();
      assert.deepStrictEqual(await cspHits(p), [], "ドパマス＋で CSP に止められたものがある");
      const ext = n.external(), kinds = {};
      for (const r of n.log) kinds[r.type] = (kinds[r.type] || 0) + 1;
      console.log(`    ネットワークのログ：全部で ${n.log.length} 件（${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join("・")}）、外へのリクエスト ${ext.length} 件・外へ出ていったもの ${n.sent.length} 件`);
      assert.deepStrictEqual(ext, [], "外へのリクエストがある");
      assert.deepStrictEqual(n.sent, [], "外へ出ていったリクエストがある");
      assert.ok(n.log.length > 5, "ログが取れていない");
      if (p.errors.length) throw new Error(p.errors.join(" / "));
    } finally { await p.close(); }
  }},
  { name: "Content-Security-Policy が効いていて、通信・外の画像・style 属性・直書きのスクリプトを止める", fn: async t => {
    const p = await open("local", { init: WATCH });
    try {
      const n = await netlog(p);
      assert.strictEqual(await p.page.getAttribute('meta[http-equiv="Content-Security-Policy"]', "content"), CSP);
      const r = await p.page.evaluate(async () => {
        const out = {};
        try { await fetch("/index.html"); out.fetch = "通った"; } catch (e) { out.fetch = "止まった"; }
        const img = new Image(); img.src = "https://example.com/x.png"; document.body.appendChild(img);
        const d = document.createElement("div"); d.innerHTML = '<p id="ink" style="color: rgb(1, 2, 3)">x</p>'; document.body.appendChild(d);
        out.style = getComputedStyle(document.getElementById("ink")).color === "rgb(1, 2, 3)" ? "効いた" : "止まった";
        const s = document.createElement("script"); s.textContent = "window.__inline = 1"; document.body.appendChild(s);
        out.script = window.__inline ? "動いた" : "止まった";
        await new Promise(r => setTimeout(r, 300));
        return out;
      });
      assert.deepStrictEqual(r, { fetch: "止まった", style: "止まった", script: "止まった" });
      const hits = await cspHits(p);
      for (const d of ["connect-src", "img-src", "style-src", "script-src"]) assert.ok(hits.some(h => h.startsWith(d)), `${d} で止まっていない: ${hits.join(" / ")}`);
      // 外の画像は、ブラウザの中で CSP に止められて、ネットワークへは出ていない
      assert.deepStrictEqual(n.sent, [], "外へ出ていった");
      assert.ok(n.external().every(x => x.failure === "csp"), JSON.stringify(n.external()));
      p.errors.length = 0;  // わざと止めさせたので、そのエラーは数えない
    } finally { await p.close(); }
  }},
  { name: "トップ画面の下に「保護者の方へ」。保護者向け・プライバシー・利用条件のページが開く", fn: async t => {
    assert.ok(await t.page.isVisible("#toParents"));
    assert.strictEqual(await t.page.textContent("#toParents"), "保護者の方へ");
    await t.page.click("#toParents"); await t.page.waitForLoadState("load");
    assert.strictEqual(await t.page.title(), "保護者の方へ｜ドパマス");
    const body = await t.page.textContent("main");
    for (const w of ["このアプリの目的", "保存するもの・保存しないもの", "ゲームのような演出について", "遊ぶ時間について", "小児科", "[連絡先を入れる]"]) assert.ok(body.includes(w), w);
    await t.page.click('a[href="privacy.html"]'); await t.page.waitForLoadState("load");
    const pv = await t.page.textContent("main");
    for (const w of ["個人情報を取得しません", "端末の中に保存するもの", "スコア", "学習記録", "記録の消し方", "記録を消す", "[連絡先を入れる]"]) assert.ok(pv.includes(w), w);
    await t.page.click('a[href="terms.html"]'); await t.page.waitForLoadState("load");
    assert.match(await t.page.textContent("main"), /\[連絡先を入れる\]/);
    await t.page.click('a[href="./"]'); await t.page.waitForLoadState("load");
    assert.strictEqual(await t.page.title(), "Dopa-Math");
  }},
  { name: "ドパマス＋のトップの「保護者の方へ」も同じページを開く", fn: async t => {
    const p = await open("local", { path: "plus/" });
    try {
      await p.page.click("#toParents"); await p.page.waitForLoadState("load");
      assert.strictEqual(new URL(p.page.url()).pathname, "/parents.html");
    } finally { await p.close(); }
  }}
];

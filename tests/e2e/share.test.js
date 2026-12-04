// 今日の学習レポートを送る：トップと結果画面から。Web Share API → 使えなければ LINE。コピー。
// 送る中身（題・文・リンク）に、名前（ニックネーム）や端末を見分ける情報が入らないこと
const assert = require("assert");
const BANNED = require("../banned-words.cjs");

const NAME = "まひろテスト";
const TEXT = "今日はドパマスで12問、正解率100％。最大12コンボ！";
// 共有の機能をニセものにして、渡された中身を記録する（mode: "share"・"none"（ない）・"cancel"・"error"）
const fake = mode => `(() => {
  window.__sent = []; window.__copied = []; window.__go = [];
  Object.defineProperty(navigator, "share", { configurable: true, value: ${mode === "none" ? "undefined" : `d => { window.__sent.push(d); return ${mode === "cancel" ? 'Promise.reject(new DOMException("x", "AbortError"))' : mode === "error" ? 'Promise.reject(new TypeError("x"))' : "Promise.resolve()"}; }`} });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: t => { window.__copied.push(t); return Promise.resolve(); } } });
  HTMLAnchorElement.prototype.click = function () { window.__go.push({ href: this.href, target: this.target, rel: this.rel }); };
})()`;
async function play(t) {
  await t.register(NAME);
  await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
  await t.clearAll();
}
// 名前・端末を見分ける情報（保存してある中身・ブラウザの情報）が入っていないか
async function noPersonal(t, s) {
  assert.ok(!s.includes(NAME), "名前が入っている: " + s);
  const stored = await t.page.evaluate(() => Object.keys(localStorage).flatMap(k => [k, localStorage.getItem(k)]));
  for (const v of stored) if (v && v.length >= 6 && !/^\d+$/.test(v)) assert.ok(!s.includes(v), "保存してある中身が入っている: " + v.slice(0, 40));
  const ua = await t.page.evaluate(() => navigator.userAgent);
  assert.ok(!s.includes(ua) && !/Mozilla|Chrome|iPhone|Android/.test(s), "ブラウザの情報が入っている");
  assert.deepStrictEqual(BANNED.filter(w => s.includes(w)), [], "出してはいけない言葉");
}

exports.tests = [
  { name: "結果画面から：Web Share API で、文面・題・アプリのリンクだけを送る（名前・端末の情報は入らない）", fn: async t => {
    await play(t);
    await t.page.evaluate(fake("share"));
    await t.page.click("#share");
    assert.ok(await t.page.isVisible("#shr"));
    assert.strictEqual(await t.page.textContent("#shrT"), TEXT);
    assert.strictEqual(await t.page.textContent("#shrGo"), "📤 送る");
    assert.strictEqual(await t.page.evaluate(() => document.activeElement.id), "shrGo");
    assert.ok(await t.page.evaluate(() => document.querySelector("#res").inert), "うしろは押せない");
    await t.page.click("#shrGo"); await t.page.waitForTimeout(100);
    const sent = await t.page.evaluate(() => window.__sent);
    assert.strictEqual(sent.length, 1);
    assert.deepStrictEqual(Object.keys(sent[0]).sort(), ["text", "title", "url"]);
    assert.strictEqual(sent[0].text, TEXT);
    assert.strictEqual(sent[0].title, "ドパマスの学習レポート");
    assert.match(sent[0].url, /^https:\/\/[^?#]+\/$/, "アプリのページ（? や # の後ろに何も付けない）");
    await noPersonal(t, JSON.stringify(sent));
    assert.strictEqual(await t.page.textContent("#shrMsg"), "送ったよ！");
    assert.deepStrictEqual(await t.page.evaluate(() => window.__go), [], "LINE は開かない");
    await t.page.click("#shrX");
    assert.ok(!(await t.page.isVisible("#shr")));
    assert.ok(!(await t.page.evaluate(() => document.querySelector("#res").inert)));
  }},
  { name: "Web Share API がないときは LINE で送るページを開く。共有でエラーのときも LINE、やめたときは何もしない", fn: async t => {
    await play(t);
    await t.page.evaluate(fake("none"));
    await t.page.click("#share");
    assert.strictEqual(await t.page.textContent("#shrGo"), "LINE で送る");
    await t.page.click("#shrGo"); await t.page.waitForTimeout(100);
    let go = await t.page.evaluate(() => window.__go);
    assert.strictEqual(go.length, 1);
    assert.match(go[0].href, /^https:\/\/line\.me\/R\/msg\/text\/\?/);
    const body = decodeURIComponent(go[0].href.split("?")[1]);
    assert.match(body, new RegExp("^" + TEXT + "\\nhttps://[^\\s]+/$"));
    assert.strictEqual(go[0].target, "_blank"); assert.match(go[0].rel, /noopener/);
    await noPersonal(t, go[0].href + body);
    for (const [mode, n] of [["error", 1], ["cancel", 0]]) {
      await t.page.evaluate(fake(mode));
      await t.page.click("#shrGo"); await t.page.waitForTimeout(100);
      go = await t.page.evaluate(() => window.__go);
      assert.strictEqual(go.length, n, mode);
    }
  }},
  { name: "コピーのボタン：文面とリンクをコピーする", fn: async t => {
    await play(t);
    await t.page.evaluate(fake("share"));
    await t.page.click("#share"); await t.page.click("#shrCp"); await t.page.waitForTimeout(100);
    const c = await t.page.evaluate(() => window.__copied);
    assert.strictEqual(c.length, 1);
    assert.match(c[0], new RegExp("^" + TEXT + "\\nhttps://[^\\s]+/$"));
    await noPersonal(t, c[0]);
    assert.match(await t.page.textContent("#shrMsg"), /コピーしたよ/);
    assert.strictEqual(await t.page.getAttribute("#shrMsg", "role"), "status");
  }},
  { name: "トップから：今日の学習レポートを開ける。今日まだ解いていないときは送れない", fn: async t => {
    await t.register(NAME);
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    assert.ok(await t.page.isVisible("#goRep"));
    await t.page.evaluate(fake("share"));
    await t.page.click("#goRep");
    assert.match(await t.page.textContent("#shrT"), /今日はまだ問題を解いていないよ/);
    assert.ok(await t.page.isDisabled("#shrGo")); assert.ok(await t.page.isDisabled("#shrCp"));
    assert.strictEqual(await t.page.evaluate(() => document.activeElement.id), "shrX");
    await t.page.keyboard.press("Escape");
    assert.ok(!(await t.page.isVisible("#shr")), "Esc で閉じる");
    // 遊んでから、次にアプリを開いたとき（トップ）
    await t.page.click("#goPlay");
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    await t.clearAll();
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    await t.page.evaluate(fake("share"));
    await t.page.click("#goRep");
    assert.strictEqual(await t.page.textContent("#shrT"), TEXT);
    await t.page.click("#shrGo"); await t.page.waitForTimeout(100);
    const sent = await t.page.evaluate(() => window.__sent);
    assert.strictEqual(sent[0].text, TEXT);
    await noPersonal(t, JSON.stringify(sent));
  }},
  { name: "名前がちがう人でも、同じ成績なら送る中身は1文字も変わらない", fn: async t => {
    const get = async () => { await t.page.evaluate(fake("share")); await t.page.click("#share"); await t.page.click("#shrGo"); await t.page.waitForTimeout(100); await t.page.click("#shrX"); return JSON.stringify(await t.page.evaluate(() => window.__sent)); };
    await play(t);
    const a = await get();
    await t.page.click("#toMap"); await t.page.click("#who"); await t.page.click("#mOut");
    await t.page.fill("#aName", "べつのなまえ"); await t.page.click("#aGo"); await t.page.waitForTimeout(300);
    await t.ev(() => screen("res"));
    const b = await get();
    assert.strictEqual(a, b);
  }}
];

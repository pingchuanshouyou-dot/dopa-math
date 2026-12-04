// ニックネームと保存：アカウントは作らず、ニックネームと記録はこの端末の中（localStorage）だけ。外へは何も送らない
const assert = require("assert");

exports.tests = [
  { name: "ニックネームだけで始められる（パスワードの欄はない）", fn: async t => {
    const p = t.page;
    assert.strictEqual(await p.textContent("#goReg"), "▶ はじめる");
    await p.click("#goReg");
    assert.strictEqual(await p.textContent("#authT"), "はじめまして！");
    assert.strictEqual(await p.locator("input[type=password]").count(), 0, "パスワードの欄はない");
    assert.ok(await p.isVisible("#aNote"), "端末の外に送らないことを書いている");
    await p.click("#aGo");
    assert.match(await p.textContent("#aErr"), /ニックネームを入れて/);
    await p.fill("#aName", "まひろ"); await p.click("#aGo"); await p.waitForTimeout(300);
    assert.strictEqual(await t.visible(), "map");
    assert.match(await p.textContent("#who"), /まひろ/);
  }},
  { name: "保存先の名前は前と同じ（今までの記録が消えない）", fn: async t => {
    await t.register("まひろ");
    const keys = await t.ev(() => Object.keys(localStorage).sort());
    assert.ok(keys.includes("dopamath-local-users") && keys.includes("dopamath-local-me"), keys.join(","));
  }},
  { name: "前の版で名前とパスワードで登録した人の記録も、そのまま読める", fn: async t => {
    await t.ev(() => {
      localStorage.setItem("dopamath-local-users", JSON.stringify({ "まひろ": { name: "まひろ", salt: "x", pw: "y", xp: 120, prog: { "1-1": 3 }, recs: [{ at: Date.now(), st: "1-1", n: 12, ok: 12, sec: 9, combo: 12, score: 150, clear: true, stars: 3 }] } }));
      localStorage.setItem("dopamath-local-me", "まひろ");
    });
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    assert.strictEqual(await t.page.textContent("#opWho"), "まひろ で遊ぶ");
    await t.page.click("#goPlay");
    assert.deepStrictEqual(await t.ev(() => [myProg["1-1"], myRecs.length, myXp]), [3, 1, 120]);
  }},
  { name: "遊んでも、この端末の外へは何も送らない（外部のサイト・CDN・フォントを読み込まない）", fn: async t => {
    const out = [];
    t.page.on("request", r => { if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(r.url()) && !r.url().startsWith("data:")) out.push(r.url()); });
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    await t.register("まひろ");
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    await t.clearAll();
    await t.page.click("#toMap"); await t.page.click("#who"); await t.page.click("#mRec");
    assert.deepStrictEqual(out, []);
  }}
];

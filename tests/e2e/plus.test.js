// ドパマス＋（積分）を実際に遊ぶテスト。問題の数学の正しさは tests/plus-problems.test.js（Vitest）
const assert = require("assert");

exports.path = "plus/";
exports.modes = ["local"];
exports.tests = [
  { name: "1-1 を遊んでクリアでき、記録はドパマスと別の場所に保存される", fn: async t => {
    await t.register("まひろ");
    assert.strictEqual(await t.page.title(), "Dopa-Math＋");
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    assert.match(await t.page.innerHTML("#eqR"), /class="bl"/, "答えの行は「□ = 」");
    await t.clearAll();
    assert.strictEqual(await t.page.textContent("#rH"), "STAGE CLEAR!");
    assert.strictEqual(await t.ev(() => myProg["1-1"]), 3);
    const keys = await t.ev(() => Object.keys(localStorage));
    assert.ok(keys.includes("dopamathplus-local-users") && !keys.includes("dopamath-local-users"), keys.join(","));
    assert.match(await t.ev(() => payload().text), /^今日はドパマス＋で12問、正解率100％。最大12コンボ！$/);
    assert.match(await t.ev(() => payload().url), /\/plus\/$/);
    assert.strictEqual(await t.page.textContent("#cTitle"), "積分デビュー🐣");
  }},
  { name: "まちがえると、積分の途中式と「□ = 答え」が出て、記録のコースは「積分」", fn: async t => {
    await t.register();
    await t.ev(() => { startStage(1, 0); q = build("w2_pow", 1); showQ(); }); await t.page.waitForTimeout(200);
    const ans = await t.ev(() => String(q.ans));
    await t.wrong(); await t.page.waitForTimeout(400);
    const x = await t.ev(() => ({ q: $("#xpQ").textContent, st: [...document.querySelectorAll("#xpSt li .xpe")].map(e => e.textContent), pt: $("#xpPt").textContent }));
    assert.ok(x.q.includes("□ = " + ans), x.q);
    assert.ok(x.st.length >= 2, x.st.join(" / "));
    assert.ok(x.st.at(-1).replace(/\s/g, "").endsWith("=" + ans), x.st.at(-1));
    assert.match(x.pt, /中身の微分/);
    await t.page.click("#xpNext"); await t.page.waitForTimeout(150);
    const d = await t.ev(() => JSON.parse(localStorage.getItem("dopamathplus-daily:_")));
    assert.strictEqual(d[0].course, "積分");
    assert.deepStrictEqual(d[0].sk.w2_pow, { n: 1, ok: 0 });
  }},
  { name: "8秒でヒントが光り、型ごとの一言が出る", fn: async t => {
    await t.register();
    await t.ev(() => { startStage(1, 0); t0 -= QUICK * 1000 + 100; });
    await t.page.waitForTimeout(200);
    assert.ok(await t.ev(() => !!$("#eqQ .hl")), "光っている所がある");
    assert.strictEqual(await t.page.textContent("#hint"), await t.ev(() => T.w2_pow.h));
  }},
  { name: "弱体化で数字が1〜2になり、答えも正しいまま", fn: async t => {
    await t.register();
    await t.ev(() => { startStage(1, 0); q = build("w2_pow", 2); showQ(); });
    const before = await t.ev(() => q.text);
    await t.page.click("#weak"); await t.page.waitForTimeout(100);
    const after = await t.ev(() => q.text);
    assert.notStrictEqual(after, before);
    await t.solve(150);
    assert.strictEqual(await t.ev(() => okN), 1, `${before} → ${after}`);
  }},
  { name: "ボスを倒せる", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 3)); await t.page.waitForTimeout(200);
    while (await t.ev(() => running && hp > 0)) await t.solve(170);
    await t.page.waitForTimeout(1200);
    assert.strictEqual(await t.page.textContent("#rH"), "BOSS撃破！");
  }}
];

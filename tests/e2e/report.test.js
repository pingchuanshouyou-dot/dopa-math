// 日別の学習記録と、結果画面の「今日の学習レポート」・記録を消す
const assert = require("assert");

const today = t => t.ev(() => dayOf());
const saved = t => t.ev(() => JSON.parse(localStorage.getItem("dopamath-daily:_")));

exports.modes = ["local"];
exports.tests = [
  { name: "日別の記録：日付・コース・問題数・正解数・スキル別の正答数と出題数だけを、この端末に保存する", fn: async t => {
    await t.register("まひろ");
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.oops(); await t.oops();
    await t.clearAll();
    const d = await saved(t), date = await today(t);
    assert.strictEqual(d.length, 1);
    assert.deepStrictEqual(Object.keys(d[0]).sort(), ["course", "date", "n", "ok", "sk"]);
    assert.strictEqual(d[0].date, date);
    assert.strictEqual(d[0].course, "初級");
    assert.strictEqual(d[0].n, 12);
    assert.strictEqual(d[0].ok, 10);
    assert.deepStrictEqual(d[0].sk, { a1_negans: { n: 12, ok: 10 } });
    // 名前などの、人がわかる情報は入らない
    assert.ok(!JSON.stringify(d).includes("まひろ"));
  }},
  { name: "結果画面の下に、今日の問題数・正解率・伸びたスキル・もう少しのスキルが出る", fn: async t => {
    await t.register();
    const date = await today(t);
    await t.ev(() => startStage(3, 0)); await t.page.waitForTimeout(200);
    // 前の日の記録と、今日の記録を入れておく
    await t.ev(date => {
      const y = dayOf(new Date(Date.now() - 864e5));  // きのう
      days = [
        { date: y, course: "中級", n: 4, ok: 1, sk: { a3_div: { n: 4, ok: 1 } } },
        { date, course: "中級", n: 7, ok: 4, sk: { a3_div: { n: 4, ok: 4 }, a3_pow: { n: 3, ok: 0 } } }
      ];
    }, date);
    await t.clearAll();
    const r = await t.ev(() => ({ n: $("#dayN").textContent, up: [...document.querySelectorAll("#dayUp li")].map(e => e.textContent), low: [...document.querySelectorAll("#dayLow li")].map(e => e.textContent) }));
    assert.match(r.n, /^今日は 19問 にチャレンジ。正解率 \d+%$/);
    assert.ok(r.up.some(l => /九九の逆で解く割り算.*25% → 100% にアップ/.test(l)), r.up.join(" / "));
    assert.ok(r.low.some(l => /2乗の基礎.*今日 0\/3問/.test(l)), r.low.join(" / "));
    assert.ok(r.up.length <= 2 && r.low.length <= 2);
    assert.ok(await t.page.isVisible("#day"));
  }},
  { name: "「記録を消す」で、日別の記録とスキルの記録を全部消す（星・ランクは残す）。やめたら何も消さない", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.clearAll();
    await t.page.evaluate(() => { window.__c = window.confirm; window.confirm = () => false; });  // 「やめる」を押す
    await t.page.click("#dayDel"); await t.page.waitForTimeout(100);
    assert.ok(await saved(t), "やめたのに消えた");
    await t.page.evaluate(() => { window.confirm = window.__c; });  // ふつうに確認（テストでは「OK」）
    await t.page.click("#dayDel"); await t.page.waitForTimeout(100);
    assert.strictEqual(await t.ev(() => localStorage.getItem("dopamath-daily:_")), null);
    assert.strictEqual(await t.ev(() => localStorage.getItem("dopamath-learner:_")), null);
    assert.strictEqual(await t.page.textContent("#dayN"), "今日の記録はまだないよ");
    assert.strictEqual(await t.ev(() => myProg["1-1"]), 3);
    // 読み込み直しても消えたまま
    await t.page.reload(); await t.page.waitForTimeout(500);
    assert.deepStrictEqual(await t.ev(() => days), []);
  }}
];

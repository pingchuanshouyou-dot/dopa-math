// 通常ステージ：入力、まちがえたときの解説、制限時間、ヒント、弱体化、星と解放
const assert = require("assert");

async function start(t, w, s) {
  await t.register();
  await t.ev(([w, s]) => startStage(w, s), [w, s]);
  await t.page.waitForTimeout(200);
}

exports.tests = [
  { name: "全問正解で★3、次のステージが開く", fn: async t => {
    await t.register();
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    await t.clearAll();
    assert.strictEqual(await t.page.textContent("#rH"), "STAGE CLEAR!");
    assert.strictEqual(await t.ev(() => myProg["1-1"]), 3);
    assert.ok(await t.page.isVisible("#nextSt"));
  }},
  { name: "まちがえても責めない：ハートはなく、下から解説が出る。自動では閉じず、「次へ」で次の問題へ", fn: async t => {
    await start(t, 0, 0);
    assert.strictEqual(await t.ev(() => document.querySelector("#heartsP, #hearts")), null);
    const q0 = await t.ev(() => q.text);
    await t.wrong(); await t.page.waitForTimeout(450);
    assert.ok(await t.page.isVisible("#xp"));
    assert.strictEqual(await t.page.textContent("#xpH"), "おしい！");
    assert.strictEqual(await t.ev(() => misses), 1);
    // 3秒たっても閉じない。読んでいる間は時間も止まっている
    await t.page.waitForTimeout(3200);
    assert.ok(await t.page.isVisible("#xp"));
    assert.strictEqual(await t.ev(() => q.text), q0);
    assert.ok(!(await t.ev(() => $("#eqQ").classList.contains("dim"))), "解説の間にヒントが光った");
    await t.page.click("#xpNext"); await t.page.waitForTimeout(200);
    assert.ok(!(await t.page.isVisible("#xp")));
    assert.notStrictEqual(await t.ev(() => q.text), q0);
    assert.strictEqual(await t.ev(() => done), 1);
  }},
  { name: "解説には、正解の式・途中式（計算の順番どおり）・ここがポイントが出て、責める言葉は使わない", fn: async t => {
    await start(t, 3, 3);
    await t.ev(() => { q = build("a4_mulback", 2); showQ(); });
    const { ans, steps } = await t.ev(() => ({ ans: q.ans, steps: q.steps.map(s => s.t) }));
    await t.wrong(); await t.page.waitForTimeout(450);
    const x = await t.ev(() => ({ q: $("#xpQ").textContent, st: [...document.querySelectorAll("#xpSt li .xpe")].map(e => e.textContent), pt: $("#xpPt").textContent, all: $("#xp").textContent }));
    assert.ok(x.q.replace(/\s/g, "").endsWith("=" + String(ans).replace("-", "−")), x.q);
    assert.deepStrictEqual(x.st.map(s => s.replace(/\s/g, "")), steps.map(s => s.replace(/\s/g, "").replace(/\^/g, "")));
    assert.ok(/×/.test(x.st[0]), "掛け算が先: " + x.st[0]);
    assert.ok(x.pt.length > 5);
    assert.ok(/ここがポイント/.test(x.all));
    assert.ok(!/ちがう|ざんねん|残念|ダメ|だめ|ミス|失敗|まちがい/.test(x.all), x.all);
  }},
  { name: "続けてまちがえても、終わるのはコンボと FEVER だけ（ハート・弱体化・ステージはそのまま）", fn: async t => {
    await start(t, 0, 0);
    for (let i = 0; i < 5; i++) await t.solve(170);
    assert.ok(await t.ev(() => fever > 0));
    const sc = await t.ev(() => score);
    for (let i = 0; i < 3; i++) {
      await t.oops();
      assert.strictEqual(await t.ev(() => fever), 0);
      assert.strictEqual(await t.ev(() => combo), 0);
    }
    assert.ok(await t.ev(() => running));
    assert.strictEqual(await t.ev(() => score), sc);
    assert.strictEqual(await t.ev(() => weakLeft), 3);
  }},
  { name: "解説は Enter でも「次へ」できる（キーボード）。開くと「次へ」にフォーカスが行く", fn: async t => {
    await start(t, 0, 0);
    await t.wrong(); await t.page.waitForTimeout(300);
    assert.strictEqual(await t.ev(() => document.activeElement.id), "xpNext");
    await t.page.keyboard.press("Enter"); await t.page.waitForTimeout(150);
    assert.ok(!(await t.page.isVisible("#xp")));
    assert.strictEqual(await t.ev(() => done), 1);
  }},
  { name: "C キーで打ちかけが消える", fn: async t => {
    await start(t, 0, 0);
    const a = await t.ev(() => String(q.ans));
    await t.key(a[0]); await t.key("C");
    assert.strictEqual(await t.ev(() => typed), "");
  }},
  { name: "3秒でヒントが光り、一言ガイドが出る", fn: async t => {
    await start(t, 3, 0);
    await t.ev(() => { q = build("a4_mulplus", 1); showQ(); });
    await t.page.waitForTimeout(3300);
    assert.ok(await t.ev(() => $("#eqQ").classList.contains("dim")));
    assert.match(await t.ev(() => $("#eqQ .hl").textContent), /×/);
    assert.match(await t.page.textContent("#hint"), /掛け算・割り算から/);
  }},
  { name: "時間切れでも責めずに解説を出し、「次へ」で次の問題へ", fn: async t => {
    await start(t, 0, 0);
    const q0 = await t.ev(() => q.text), lim = await t.ev(() => LIMIT[0]);
    await t.page.waitForTimeout(lim * 1000 + 200);
    assert.ok(await t.page.isVisible("#xp"));
    assert.strictEqual(await t.page.textContent("#xpH"), "じっくり考えたね！");
    await t.page.waitForTimeout(1500);
    assert.ok(await t.page.isVisible("#xp"), "自動で閉じた");
    await t.page.click("#xpNext"); await t.page.waitForTimeout(200);
    assert.notStrictEqual(await t.ev(() => q.text), q0);
  }},
  { name: "弱体化：数字が小さくなり、もう最小なら回数を使わない", fn: async t => {
    await start(t, 3, 0);
    await t.ev(() => { q = build("a4_mulplus", 2); while (!/[34]/.test(q.text)) q = build("a4_mulplus", 2); showQ(); });
    const before = await t.ev(() => q.text);
    await t.page.click("#weak"); await t.page.waitForTimeout(100);
    const after = await t.ev(() => q.text);
    assert.ok(Math.max(...after.match(/\d+/g).map(Number)) <= 2, `${before} → ${after}`);
    assert.strictEqual(await t.ev(() => weakLeft), 2);
    await t.ev(() => { running = false; startStage(2, 6); q = build("a3_pow", 0); while (!/^\(?−?2\)?\^2$/.test(q.text)) q = build("a3_pow", 0); showQ(); });
    await t.page.click("#weak"); await t.page.waitForTimeout(100);
    assert.match(await t.page.textContent("#pop"), /最弱/);
    assert.strictEqual(await t.ev(() => weakLeft), 3);
  }},
  { name: "まちがいが3〜4回で★2、5回から★1。★1 では次のステージは開かずリトライを出す", fn: async t => {
    await start(t, 0, 0);
    for (let i = 0; i < 3; i++) await t.oops();
    assert.strictEqual(await t.ev(() => starsOf(true)), 2);
    for (let i = 0; i < 2; i++) await t.oops();
    assert.strictEqual(await t.ev(() => misses), 5);
    await t.clearAll();
    assert.strictEqual(await t.ev(() => myProg["1-1"]), 1);
    assert.ok(!(await t.page.isVisible("#nextSt")));
    assert.strictEqual(await t.page.textContent("#again"), "🔁 リトライ");
    assert.ok(await t.ev(() => !unlocked(0, 1)));
  }},
  { name: "12問のうち、解説を見て進んだ問題も1問に数える", fn: async t => {
    await start(t, 0, 0);
    for (let i = 0; i < 11; i++) await t.solve(170);
    await t.oops(); await t.page.waitForTimeout(300);
    assert.strictEqual(await t.visible(), "res");
    assert.strictEqual(await t.page.textContent("#rH"), "STAGE CLEAR!");
    assert.strictEqual(await t.page.textContent("#rN"), "12");
  }},
  { name: "やめた直後に別のステージを始めても、前のステージの予約が動かない", fn: async t => {
    await start(t, 2, 0);
    await t.solve(0);
    await t.ev(() => { running = false; startStage(3, 0); q = build("a4_mulplus", 0); showQ(); });
    const mine = await t.ev(() => q.text);
    await t.page.waitForTimeout(300);
    assert.strictEqual(await t.ev(() => q.text), mine);
  }}
];

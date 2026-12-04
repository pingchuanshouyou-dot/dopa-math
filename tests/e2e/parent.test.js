// 保護者メニュー：保護者ゲートと、遊びすぎ対策（1日の目安時間・ひと休みの画面・演出をおさえる）
const assert = require("assert");

const Y = new Date().getFullYear();
async function openParent(t, year = Y - 40) {
  await t.page.click("#who"); await t.page.click("#mParent");
  await t.page.fill("#gateA", String(year)); await t.page.click("#gateGo");
}
// 今日、これだけ遊んだことにする（秒）
const played = (t, sec) => t.ev(sec => { myRecs.push({ ...(myRecs[0] || { st: "1-1", n: 1, ok: 1, miss: 0, sec: 1, combo: 1, score: 10, clear: true, stars: 3 }), at: Date.now(), play: sec }); }, sec);

exports.modes = ["local"];
exports.tests = [
  { name: "保護者ゲート：子どもの年の生まれ年では入れず、大人なら入れる。5分間はもう聞かない", fn: async t => {
    await t.register();
    await openParent(t, Y - 13);
    assert.ok(await t.page.isVisible("#gate"));
    assert.match(await t.page.textContent("#gateErr"), /保護者の方だけ/);
    await t.page.fill("#gateA", "abcd"); await t.page.click("#gateGo");
    assert.match(await t.page.textContent("#gateErr"), /保護者の方だけ/);
    await t.page.fill("#gateA", String(Y - 40)); await t.page.click("#gateGo");
    assert.strictEqual(await t.visible(), "parent");
    assert.match(await t.page.textContent("#pToday"), /今日の学習時間：\d+分/);
    await t.page.click("#parentBack");
    await t.page.click("#who"); await t.page.click("#mParent");
    assert.strictEqual(await t.visible(), "parent", "2回目はゲートなし");
  }},
  { name: "「やめる」でゲートを閉じると保護者メニューは開かない", fn: async t => {
    await t.register();
    await t.page.click("#who"); await t.page.click("#mParent"); await t.page.click("#gateX");
    assert.ok(await t.page.isHidden("#gate"));
    assert.strictEqual(await t.visible(), "map");
  }},
  { name: "標準は「目安30分・ひと休み10分ごと・演出ふつう」で、設定は再読み込みしても残る", fn: async t => {
    await t.register();
    await openParent(t);
    assert.deepStrictEqual(await t.ev(() => [$("#pDaily").value, $("#pHard").checked, $("#pBreak").value, $("#pCalm").checked]), ["30", false, "10", false]);
    await t.page.selectOption("#pDaily", "45"); await t.page.selectOption("#pBreak", "15"); await t.page.check("#pHard");
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    assert.deepStrictEqual(await t.ev(() => parentSet()), { daily: 45, hard: true, brk: 15, calm: null });
  }},
  { name: "続けて10分遊ぶと、ステージの途中でも「ひと休みしよう」が出る。押すまで閉じず、その間は時間が止まる", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    const q0 = await t.ev(() => q.text);
    await t.ev(() => { sinceBreak = 10 * 60; }); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.visible(), "brk");
    assert.strictEqual(await t.page.textContent("#brkH"), "ひと休みしよう");
    assert.strictEqual(await t.ev(() => document.activeElement.id), "brkGo");
    // Esc・数字キー・画面の外を押しても閉じない。制限時間も進まない
    await t.page.keyboard.press("Escape"); await t.page.keyboard.press("5"); await t.page.mouse.click(5, 5);
    await t.page.waitForTimeout((await t.ev(() => LIMIT[0])) * 1000 + 300);
    assert.strictEqual(await t.visible(), "brk");
    assert.strictEqual(await t.ev(() => q.text), q0);
    assert.strictEqual(await t.ev(() => typed), "");
    // 「続ける」で同じ問題の続きから
    await t.page.click("#brkGo"); await t.page.waitForTimeout(150);
    assert.strictEqual(await t.visible(), "");
    assert.strictEqual(await t.ev(() => q.text), q0);
    assert.ok(await t.ev(() => playing() < 5));
    await t.solve(170);
    assert.strictEqual(await t.ev(() => okN), 1);
  }},
  { name: "「続ける」のあとも、また続けて10分たつと出る（その日は10分ごと）。「ここでおわる」でステージを終える", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.ev(() => { sinceBreak = 10 * 60; }); await t.page.waitForTimeout(200);
    await t.page.click("#brkGo"); await t.page.waitForTimeout(150);
    await t.ev(() => { sinceBreak = 9 * 60; }); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.visible(), "", "9分ではまだ出ない");
    await t.ev(() => { sinceBreak = 10 * 60; }); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.visible(), "brk", "また10分で出る");
    // テンキーは画面の下にかくれて押せない。キーボードから打っても入らない
    await t.ev(() => { for (const c of String(q.ans)) press(c); });
    assert.strictEqual(await t.ev(() => okN), 0);
    await t.page.click("#brkEnd"); await t.page.waitForTimeout(300);
    assert.strictEqual(await t.ev(() => running), false);
  }},
  { name: "続けて遊んだ時間は、その日のうちは読み込み直しても続きから数える", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.ev(() => { sinceBreak = 8 * 60; });
    await t.clearAll();
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    assert.ok(await t.ev(() => playing() >= 8 * 60));
    await t.ev(() => { sinceBreak += 2 * 60; }); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.visible(), "brk");
  }},
  { name: "ひと休みの画面を「出さない」にすると、何分遊んでも出ない", fn: async t => {
    await t.register();
    await t.ev(() => saveParent({ brk: 0 }));
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.ev(() => { sinceBreak = 120 * 60; }); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.visible(), "");
  }},
  { name: "目安時間をこえると声をかける。「遊べないようにする」なら次のステージを出さず、始めようとすると休みの画面", fn: async t => {
    await t.register();
    await played(t, 31 * 60);
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    await t.clearAll();
    assert.match(await t.page.textContent("#rCare"), /目安時間（30分）/);
    assert.ok(await t.page.isVisible("#nextSt"), "標準（こえても遊べる）なら次へ進める");
    await t.page.click("#toMap");
    await openParent(t); await t.page.check("#pHard"); await t.page.click("#parentBack");
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo");
    assert.strictEqual(await t.visible(), "rest");
    assert.match(await t.page.textContent("#restMsg"), /目安時間（30分）/);
    assert.strictEqual(await t.ev(() => running), false);
    await t.page.click("#restBack");
    assert.strictEqual(await t.visible(), "map");
  }},
  { name: "目安時間を「なし」にすると、何分遊んでも止めない", fn: async t => {
    await t.register();
    await t.ev(() => saveParent({ daily: 0, hard: true }));
    await played(t, 300 * 60);
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(200);
    assert.strictEqual(await t.ev(() => running), true);
  }},
  { name: "演出をおさえると、背景の動き・画面のゆれ・粒子が止まる（保護者メニューからも名前メニューからも）", fn: async t => {
    await t.register();
    await openParent(t); await t.page.check("#pCalm"); await t.page.click("#parentBack");
    assert.ok(await t.ev(() => document.body.classList.contains("calm")));
    await t.ev(() => { startStage(0, 0); fever = 3; }); await t.page.waitForTimeout(200);
    await t.ev(() => document.body.classList.add("fever"));
    assert.strictEqual(await t.ev(() => getComputedStyle(document.body).animationName), "none", "フィーバーの背景");
    await t.solve(30);
    assert.strictEqual(await t.ev(() => document.querySelectorAll(".p, .kp").length), 0, "紙吹雪・キーの💗が出ない");
    await t.ev(() => fx($("#stage"), "shake"));
    assert.strictEqual(await t.ev(() => getComputedStyle($("#stage")).animationName), "none", "画面のゆれ");
    await t.ev(() => { running = false; goMap(); screen("open"); });
    assert.strictEqual(await t.ev(() => getComputedStyle(document.querySelector(".fl")).animationName), "none", "流れる数字");
    // 名前メニューでオフにもどせる
    await t.ev(() => goMap()); await t.page.click("#who");
    assert.strictEqual(await t.page.getAttribute("#mCalm", "aria-checked"), "true");
    await t.page.click("#mCalm");
    assert.ok(!(await t.ev(() => document.body.classList.contains("calm"))));
    assert.strictEqual(await t.ev(() => parentSet().calm), false);
  }},
  { name: "端末の「視差効果を減らす」がオンなら、演出をおさえるは最初からオン", fn: async t => {
    const { open } = require("../helpers");
    const p = await open("local", { context: { reducedMotion: "reduce" } });
    try {
      await p.register();
      assert.ok(await p.ev(() => document.body.classList.contains("calm")));
      await p.page.click("#who");
      assert.strictEqual(await p.page.textContent("#mCalmV"), "オン");
      assert.strictEqual(await p.ev(() => parentSet().calm), null, "選んでいないうちは端末に合わせる");
    } finally { await p.close(); }
  }},
  { name: "フィーバーの背景は、ゆっくり行って戻る色の変化だけ（1秒に3回をこえて点滅しない）", fn: async t => {
    await t.register();
    await t.ev(() => { startStage(0, 0); document.body.classList.add("fever"); });
    const a = await t.ev(() => { const c = getComputedStyle(document.body); return { name: c.animationName, dur: parseFloat(c.animationDuration), dir: c.animationDirection }; });
    assert.strictEqual(a.name, "fv");
    assert.ok(a.dur >= 3, `1往復の片道が ${a.dur} 秒`);
    assert.strictEqual(a.dir, "alternate", "急に最初の色にもどらない");
  }},
  { name: "記録に遊んだ時間（play）が入る", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(1200);
    await t.clearAll();
    const r = await t.ev(() => myRecs[0]);
    assert.ok(Number.isInteger(r.play) && r.play >= 1, JSON.stringify(r));
  }}
];

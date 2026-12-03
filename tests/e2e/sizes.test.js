// 画面の大きさ：iPhone の小さい画面から iPad・PC まで、いちばん長い式・テンキー・マップがはみ出さない
const assert = require("assert");
const { open } = require("../helpers");

const VP = [[320, 568], [375, 667], [390, 844], [430, 932], [744, 1133], [820, 1180], [1180, 820], [1024, 1366], [1280, 800], [1920, 1080]];

async function check(t, oneLine) {
  await t.register("まひろ");
  for (const [w, h] of VP) {
    await t.page.setViewportSize({ width: w, height: h });
    const bad = await t.ev(oneLine => {
      const pageX = () => document.documentElement.scrollWidth > innerWidth + 1, out = [];
      goMap();
      if (pageX()) out.push("マップが横にはみ出す");
      // いちばん長い式（各型 L2 で100問ずつ作り、文字数が最大のもの）
      let worst = null;
      for (const k of Object.keys(T)) for (let i = 0; i < 100; i++) { const x = build(k, 2); if (x && (!worst || x.text.length > worst.text.length)) worst = x; }
      startStage(0, 0); q = worst; showQ();
      const c = $("#card").getBoundingClientRect(), e = $("#eqQ"), eb = e.getBoundingClientRect(), rb = $("#eqR").getBoundingClientRect(), pad = $("#pad").getBoundingClientRect();
      if (e.scrollWidth > e.clientWidth + 1) out.push("式が横にはみ出す");
      if (eb.top < c.top || rb.bottom > c.bottom + 1 || eb.left < c.left - 1 || eb.right > c.right + 1) out.push("式がカードからはみ出す: " + worst.text);
      if (pad.bottom > innerHeight + 1) out.push("テンキーが画面の下で切れる");
      if (pageX()) out.push("遊ぶ画面が横にはみ出す");
      const lines = Math.round(eb.height / parseFloat(getComputedStyle(e).lineHeight));
      if (oneLine && lines !== 1) out.push(`式が ${lines} 行になった: ${worst.text}`);
      if (parseFloat(getComputedStyle(e).fontSize) < 14) out.push("式の文字が小さすぎる");
      if (rb.bottom > $("#hint").getBoundingClientRect().top + 2) out.push("答えの行がヒントの文字にかぶる");
      running = false; return out;
    }, oneLine);
    assert.deepStrictEqual(bad, [], `${w}x${h}`);
  }
}

exports.modes = ["local"];
exports.tests = [
  { name: "ドパマス：320×568〜PC で、いちばん長い式が1行に入り、テンキー・マップもはみ出さない", fn: t => check(t, true) },
  { name: "ドパマス＋：320×568〜PC で、いちばん長い式・テンキー・マップがはみ出さない", fn: async t => {
    const p = await open("local", { path: "plus/" });
    try { await check(p); if (p.errors.length) throw new Error(p.errors.join(" / ")); } finally { await p.close(); }
  }},
  { name: "ドパマス＋：log|..| のかたまりは途中で改行しない", fn: async t => {
    const p = await open("local", { path: "plus/" });
    try {
      await p.register("まひろ");
      await p.page.setViewportSize({ width: 320, height: 568 });
      const r = await p.ev(() => { startStage(0, 0); do q = build("w3_log", 2); while (!q); showQ(); const n = $("#eqQ .nw"); const res = n && { text: n.textContent, lines: Math.round(n.getBoundingClientRect().height / parseFloat(getComputedStyle($("#eqQ")).lineHeight)) }; running = false; return res; });
      assert.ok(r && /^log\|.+\|$/.test(r.text), JSON.stringify(r));
      assert.strictEqual(r.lines, 1);
    } finally { await p.close(); }
  }}
];

// 長い式ほど文字が小さくなり、短い式は大きいまま。画面が広いほど大きく出る
exports.tests.push({ name: "式の文字の大きさは、はみ出さない範囲で自動で決まる（長い式は小さく、広い画面は大きく）", fn: async t => {
  await t.register();
  const size = (w, h, text) => t.page.setViewportSize({ width: w, height: h }).then(() => t.ev(k => {
    // k の型で、いちばん長い式
    let w = null; for (let i = 0; i < 300; i++) { const x = build(k, 2); if (!w || x.text.length > w.text.length) w = x; }
    startStage(0, 0); q = w; showQ(); const px = parseFloat(getComputedStyle($("#eqQ")).fontSize); running = false; return px;
  }, text));
  const shortSE = await size(320, 568, "a1_negans"), longSE = await size(320, 568, "a4_divback"), longPC = await size(1280, 800, "a4_divback");
  assert.ok(longSE < shortSE, `iPhone SE で 短い式 ${shortSE}px・長い式 ${longSE}px`);
  assert.ok(longPC > longSE, `長い式が iPhone SE ${longSE}px・PC ${longPC}px`);
}});

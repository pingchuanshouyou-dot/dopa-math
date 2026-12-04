// iPhone の Safari・ホーム画面に追加（PWA）向けの動き：音の準備とお知らせ、振動の代わり、タッチの扱い、画面の高さ、PWA の設定
const assert = require("assert");
const { open } = require("../helpers");

// iPhone の Safari のように、振動の機能がない状態にする
const NO_VIBRATE = `Object.defineProperty(Navigator.prototype, "vibrate", { value: undefined, configurable: true });`;

exports.modes = ["local"];
exports.tests = [
  { name: "音：最初のタップで音の準備ができる", fn: async t => {
    assert.strictEqual(await t.ev(() => typeof ac), "undefined");
    await t.page.click("#goReg");
    assert.strictEqual(await t.ev(() => ac && ac.state), "running");
  }},
  { name: "音：「音が聞こえないときは」のお知らせは、初めてのステージで1回だけ出て、タップで消える", fn: async t => {
    await t.register();
    await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    assert.ok(await t.page.isVisible("#sndTip"));
    assert.match(await t.page.textContent("#sndTip"), /マナーモード（消音スイッチ）/);
    // お知らせは、カード（式・答え・弱体化ボタン）にも、上の ✕・🔊 にもかぶらない
    for (const [w, h] of [[320, 568], [390, 844], [1280, 800]]) {
      await t.page.setViewportSize({ width: w, height: h });
      const r = await t.ev(() => { const a = $("#sndTip").getBoundingClientRect(); return { tip: [a.top, a.bottom], card: $("#card").getBoundingClientRect().top, hud: $(".hud").getBoundingClientRect().bottom }; });
      assert.ok(r.tip[1] <= r.card && r.tip[0] >= r.hud, `${w}x${h} ${JSON.stringify(r)}`);
    }
    await t.page.click("#sndTip");
    assert.ok(await t.page.isHidden("#sndTip"));
    await t.ev(() => finish("quit"));
    await t.page.reload(); await t.page.waitForFunction(() => document.querySelector("#opLoad").hidden);
    await t.page.click("#goPlay"); await t.page.click('.node[data-s="0"]'); await t.page.click("#shGo"); await t.page.waitForTimeout(200);
    assert.ok(await t.page.isHidden("#sndTip"), "2回目は出ない");
  }},
  { name: "振動：振動できない環境では何もせず、正解でカードがはずみ、まちがいで画面がゆれる", fn: async t => {
    const p = await open("local", { init: NO_VIBRATE });
    try {
      await p.register();
      await p.ev(() => startStage(0, 0)); await p.page.waitForTimeout(200);
      await p.solve(0);
      assert.ok(await p.ev(() => $("#card").classList.contains("okb")), "正解でカードがはずむ");
      assert.strictEqual(await p.ev(() => getComputedStyle($("#card")).animationName), "okb");
      await p.page.waitForTimeout(200);
      await p.wrong();
      assert.strictEqual(await p.ev(() => getComputedStyle($("#stage")).animationName), "sh", "まちがいで画面がゆれる");
      assert.deepStrictEqual(p.errors, []);
    } finally { await p.close(); }
  }},
  { name: "振動の代わりの動きは、端末の「視差効果を減らす」がオンなら出さない", fn: async t => {
    const p = await open("local", { context: { reducedMotion: "reduce" } });
    try {
      await p.register();
      await p.ev(() => startStage(0, 0)); await p.page.waitForTimeout(200);
      await p.solve(0);
      assert.strictEqual(await p.ev(() => getComputedStyle($("#card")).animationName), "none");
      await p.page.waitForTimeout(200);
      await p.wrong();
      assert.strictEqual(await p.ev(() => getComputedStyle($("#stage")).animationName), "none");
    } finally { await p.close(); }
  }},
  { name: "タッチ：ダブルタップで拡大しない・カードとテンキーの上は指の動きを取られない・長押しで文字を選ばない", fn: async t => {
    const st = await t.ev(() => ({
      html: getComputedStyle(document.documentElement).touchAction,
      stage: getComputedStyle($("#stage")).touchAction, pad: getComputedStyle($("#pad")).touchAction,
      select: getComputedStyle(document.body).webkitUserSelect || getComputedStyle(document.body).userSelect,
      over: getComputedStyle(document.body).overscrollBehaviorY
    }));
    assert.deepStrictEqual(st, { html: "manipulation", stage: "none", pad: "none", select: "none", over: "none" });
    // 入力欄は選べる
    assert.strictEqual(await t.ev(() => getComputedStyle($("#aName")).userSelect), "text");
  }},
  { name: "タッチ：2本指の拡大は、ステージ中だけ止める（ほかの画面では拡大できる）", fn: async t => {
    await t.register();
    const pinch = () => t.ev(() => { const e = new Event("gesturestart", { cancelable: true }); document.dispatchEvent(e); return e.defaultPrevented; });
    assert.strictEqual(await pinch(), false, "マップでは拡大できる");
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(100);
    assert.strictEqual(await pinch(), true, "ステージ中は拡大しない");
  }},
  { name: "画面の高さ：見えている高さ（dvh）に合わせ、アドレスバーが出入りしてもテンキーが切れない", fn: async t => {
    await t.register();
    await t.ev(() => startStage(0, 0)); await t.page.waitForTimeout(100);
    for (const h of [667, 553, 667]) {  // アドレスバーが出る（高さが減る）→ 引っこむ
      await t.page.setViewportSize({ width: 375, height: h }); await t.page.waitForTimeout(50);
      const r = await t.ev(() => ({ html: document.documentElement.getBoundingClientRect().height, pad: $("#pad").getBoundingClientRect().bottom, ih: innerHeight }));
      assert.strictEqual(Math.round(r.html), r.ih, `高さ ${h}`);
      assert.ok(r.pad <= r.ih + 1, `高さ ${h} でテンキーが切れる`);
    }
  }},
  { name: "ノッチ・ホームバーの分の余白（safe-area）を取っている", fn: async t => {
    const css = await t.ev(() => [...document.styleSheets].flatMap(s => [...s.cssRules].map(r => r.cssText)).join("\n"));
    for (const side of ["top", "bottom", "left", "right"]) assert.ok(css.includes(`safe-area-inset-${side}`), side);
    assert.match(await t.page.getAttribute('meta[name="viewport"]', "content"), /viewport-fit=cover/);
  }},
  { name: "ホーム画面に追加（PWA）：アプリの名前・アイコン・全画面の設定がある", fn: async t => {
    // ページの中からは通信できない（CSP の connect-src 'none'）ので、テストの側から読む
    const get = async sel => t.page.request.get(await t.page.$eval(sel, l => l.href));
    const mr = await get('link[rel="manifest"]'), m = { ok: mr.ok(), ...(await mr.json()) };
    assert.ok(m.ok);
    assert.strictEqual(m.short_name, "ドパマス");
    assert.strictEqual(m.display, "standalone");
    assert.ok(m.icons.some(i => i.sizes === "512x512"));
    for (const sel of ['link[rel="apple-touch-icon"]', 'meta[name="apple-mobile-web-app-capable"]', 'meta[name="apple-mobile-web-app-status-bar-style"]'])
      assert.ok(await t.page.locator(sel).count(), sel);
    const icon = (await get('link[rel="apple-touch-icon"]')).status();
    assert.strictEqual(icon, 200);
  }},
  { name: "ドパマス＋もホーム画面に追加でき、ドパマスとは別のアプリになる", fn: async t => {
    const p = await open("local", { path: "plus/" });
    try {
      const m = await (await p.page.request.get(await p.page.$eval('link[rel="manifest"]', l => l.href))).json();
      assert.strictEqual(m.short_name, "ドパマス＋");
      assert.strictEqual(m.scope, "./");
    } finally { await p.close(); }
  }}
];

// リンクを共有したときのプレビュー画像（OGP・X のカード。1200×630）を作る：node scripts/ogp.mjs
// 色・簡単な図形・文字だけで描く（写真・キャラクター・ほかのロゴは使わない）。文字は端末にある日本語のフォント
//   public/ogp.png（ドパマス）・public/plus/ogp.png（ドパマス＋）
import { chromium } from "playwright";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "public");
const APPS = {
  "": { name: "ドパマス", sub: "正負の数の計算を、<br>ゲーム感覚でサクサク練習", chips: ["(−3)×4", "−8÷(−2)", "−5−(−7)"], bg: ["#ff2d8f", "#ff8a3d"], mark: "pm" },
  "plus/": { name: "ドパマス＋", sub: "積分の計算を、<br>ゲーム感覚でサクサク練習", chips: ["∫ x² dx", "∫ eˣ dx", "∫ cos x dx"], bg: ["#7b3dff", "#ff2d8f"], mark: "int" }
};
const bar = (x, y, w, h, c) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${c}"/>`;
const MARK = {
  pm: bar(180, 180, 210, 62, "#fff") + bar(180, 180, 62, 210, "#fff") + bar(330, 340, 190, 62, "#ffe14d"),
  int: `<path d="M300 120c-38-28-82-6-84 52l-7 172c-2 58-46 80-84 52" fill="none" stroke="#fff" stroke-width="54" stroke-linecap="round"/>` + bar(340, 250, 100, 34, "#ffe14d") + bar(340, 250, 34, 100, "#ffe14d")
};
const html = a => `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0}
.c{position:relative;width:1200px;height:630px;overflow:hidden;background:linear-gradient(135deg,${a.bg[0]},${a.bg[1]});font-family:"Noto Sans CJK JP","Hiragino Sans","WenQuanYi Zen Hei","IPAGothic",sans-serif;color:#fff}
.dot{position:absolute;border-radius:50%;background:#fff;opacity:.16}
svg{position:absolute;left:70px;top:105px;width:420px;height:420px;filter:drop-shadow(0 14px 18px rgba(60,10,40,.28))}
.t{position:absolute;left:520px;top:120px;right:60px}
h1{margin:0;font-size:116px;font-weight:900;-webkit-text-stroke:4px #fff;letter-spacing:.02em;line-height:1.1;text-shadow:0 8px 22px rgba(60,10,40,.25)}
p{margin:22px 0 0;font-size:40px;font-weight:800;-webkit-text-stroke:1px #fff;line-height:1.4}
.chips{display:flex;gap:16px;margin-top:40px;flex-wrap:wrap}
.chips span{background:rgba(255,255,255,.95);color:#2a1340;border-radius:999px;padding:12px 26px;font-size:34px;font-weight:900}
.foot{position:absolute;left:520px;bottom:52px;font-size:28px;font-weight:800;opacity:.92}
</style><div class="c">
<i class="dot" style="width:260px;height:260px;right:-60px;top:-80px"></i><i class="dot" style="width:150px;height:150px;left:-40px;bottom:-50px"></i><i class="dot" style="width:60px;height:60px;right:180px;bottom:90px"></i>
<svg viewBox="0 0 512 512">${MARK[a.mark]}</svg>
<div class="t"><h1>${a.name}</h1><p>${a.sub}</p><div class="chips">${a.chips.map(c => `<span>${c}</span>`).join("")}</div></div>
<div class="foot">登録はニックネームだけ・記録は端末の中だけ</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const [dir, a] of Object.entries(APPS)) {
  await page.setContent(html(a)); await page.evaluate(() => document.fonts.ready);
  await page.locator(".c").screenshot({ path: path.join(ROOT, dir, "ogp.png") });
}
await browser.close();
console.log("OGP の画像を作りました");

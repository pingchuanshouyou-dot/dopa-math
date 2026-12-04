// アプリのアイコン（public/ と public/plus/ の PNG）を作る：node scripts/icons.mjs
// 色と簡単な図形だけで描く（文字・キャラクター・ほかのロゴは使わない）。
//   ドパマス：正負の数なので、白い「＋」と黄色い「−」
//   ドパマス＋：積分なので、白い線で描いた ∫ の形と、黄色い小さな「＋」
// maskable（Android で丸や角丸に切り取られるアイコン）は、絵を真ん中の 80% の円の中に収める
import { chromium } from "playwright";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "public");
const bar = (x, y, w, h, fill) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${fill}"/>`;
const plus = (x, y, s, t, fill) => bar(x, y, s, t, fill) + bar(x, y, t, s, fill);
const APPS = {
  "": {  // ドパマス
    bg: ["#ff2d8f", "#ff8a3d"],
    art: plus(192, 192, 190, 56, "#fff") + bar(332, 338, 170, 56, "#ffe14d") +
      `<circle cx="352" cy="164" r="16" fill="#fff" opacity=".85"/><circle cx="164" cy="354" r="11" fill="#ffe14d" opacity=".9"/>`
  },
  "plus/": {  // ドパマス＋
    bg: ["#7b3dff", "#ff2d8f"],
    art: `<path d="M318 132c-34-26-74-6-76 46l-6 156c-2 52-42 72-76 46" fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round"/>` +
      plus(352, 246, 92, 30, "#ffe14d") + `<circle cx="158" cy="160" r="14" fill="#fff" opacity=".85"/>`
  }
};
const svg = (a, mask) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a.bg[0]}"/><stop offset="1" stop-color="${a.bg[1]}"/></linearGradient>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#3a0a2a" flood-opacity=".25"/></filter></defs>
<rect width="512" height="512" fill="url(#g)"/>
<g filter="url(#s)" transform="${mask ? "translate(256 256) scale(.8) translate(-256 -256)" : ""}">${a.art}</g></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [dir, a] of Object.entries(APPS)) {
  for (const [name, size, mask] of [["icon-180", 180, false], ["icon-192", 192, false], ["icon-512", 512, false], ["icon-maskable-192", 192, true], ["icon-maskable-512", 512, true]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(a, mask)}`);
    await page.screenshot({ path: path.join(ROOT, dir, name + ".png"), omitBackground: false });
  }
}
await browser.close();
console.log("アイコンを作りました");

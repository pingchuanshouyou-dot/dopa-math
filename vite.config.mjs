// Vite の設定：ドパマス（index.html）とドパマス＋（plus/index.html）の2ページをビルドする
import { defineConfig } from "vite";
import { resolve, relative, join } from "node:path";
import { createHash } from "node:crypto";
import fs from "node:fs";

const root = import.meta.dirname;

/* ---------- テスト用のビルドだけで使う仕組み ----------
   ブラウザで遊ぶテスト（tests/e2e）は、ゲームの中の変数や関数（q・running・startStage など）を直接見たり変えたりする。
   モジュールにすると外から見えなくなるので、DM_TEST=1 でビルドしたときだけ、src/ の各ファイルの一番上の
   変数・関数を globalThis.__dmReg に登録する（読む・書く用の窓口）。本番のビルドには何も入らない */
function topNames(code) {
  const names = new Map();  // 名前 → 書きかえられるか（let）
  for (const m of code.matchAll(/^(?:export )?(?:async function|function)\s+([\w$]+)/gm)) names.set(m[1], false);
  for (const m of code.matchAll(/^(?:export )?(const|let) /gm)) {
    let i = m.index + m[0].length, depth = 0, cur = "";
    const parts = [];
    for (; i < code.length; i++) {
      const c = code[i];
      if (c === '"' || c === "'" || c === "`") { const q = c; cur += c; i++; while (i < code.length && code[i] !== q) { if (code[i] === "\\") { cur += code[i]; i++; } cur += code[i]; i++; } cur += q; continue; }
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      if (depth === 0 && (c === "," || c === ";")) { parts.push(cur); cur = ""; if (c === ";") break; continue; }
      if (depth === 0 && c === "\n" && !/=\s*$|,\s*$/.test(cur) && cur.includes("=")) { parts.push(cur); break; }
      cur += c;
    }
    for (const p of parts) {
      const d = p.trim().match(/^\{([^}]*)\}\s*=/);
      if (d) d[1].split(",").map(x => x.trim()).filter(Boolean).forEach(n => names.set(n, m[1] === "let"));
      else { const n = p.trim().match(/^([\w$]+)/); if (n) names.set(n[1], m[1] === "let"); }
    }
  }
  return names;
}
/* ---------- Content-Security-Policy（子どもが使うので、外とは一切通信しない） ----------
   ・読み込むのは同じ場所（'self'）のファイルだけ。外のフォント・計測・広告・CDN は使わない
   ・画像は同じ場所と data: だけ。style 属性や <script> の直書きも使わない
   ・connect-src 'none'：ページの中から fetch・XHR・WebSocket などで通信しない
   ・LINE で送るときは、リンク（a 要素）で LINE のページへ移るだけ（通信ではなく、押したときのページの移動）
   ・worker-src 'self'：オフラインで遊ぶための Service Worker（dist/sw.js。同じ場所のファイルだけをあつかう）を使うため
   ビルドした HTML の <meta> に入れる（GitHub Pages はヘッダーを付けられないため）。Cloudflare Pages では public/_headers で
   同じものをヘッダーでも送る（ヘッダーでしか効かない frame-ancestors 'none' も足す。tests/no-external.test.js で中身がそろっているか確かめる）。
   開発中（npm run dev）は Vite の自動更新が通信を使うので入れない。public/ の保護者向けページにも同じものを書いてある */
export const CSP = [
  "default-src 'self'", "img-src 'self' data:", "style-src 'self'", "script-src 'self'", "connect-src 'none'",
  "font-src 'self'", "media-src 'self'", "manifest-src 'self'", "object-src 'none'", "frame-src 'none'", "worker-src 'self'",
  "base-uri 'self'", "form-action 'none'"
].join("; ");
function csp() {
  return {
    name: "dopamath-csp",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
    }
  };
}
/* ---------- Service Worker（オフラインで遊べるようにする。src/sw.js・src/pwa.js） ----------
   ビルドが終わったら、出来上がったファイルの一覧と、その中身から作った版の番号を src/sw.js に入れて dist/sw.js を作る。
   中身が1つでも変わると版の番号が変わるので、ブラウザが「新しいバージョンがある」と気づける */
function serviceWorker() {
  let out;
  return {
    name: "dopamath-sw",
    apply: "build",
    configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
      const files = walk(out).map(f => relative(out, f).split("\\").join("/")).filter(f => f !== "sw.js" && !f.endsWith(".map") && !f.endsWith("ogp.png") && !f.split("/").pop().startsWith("_")).sort();
      // リンクのプレビュー画像はオフラインでいらない。_headers（Cloudflare Pages の設定）は配信されないので入れない
      const h = createHash("sha256");
      for (const f of files) h.update(f).update(fs.readFileSync(join(out, f)));
      // "./" と "plus/" は、それぞれの index.html を開いたときの URL
      const list = [...files.filter(f => f.endsWith("index.html")).map(f => f.replace(/index\.html$/, "") || "./"), ...files];
      const sw = fs.readFileSync(resolve(root, "src/sw.js"), "utf8")
        .replace('const VERSION = "__VERSION__";', `const VERSION = ${JSON.stringify(h.digest("hex").slice(0, 12))};`)
        .replace("const FILES = __FILES__;", `const FILES = ${JSON.stringify(list)};`);
      fs.writeFileSync(join(out, "sw.js"), sw);
    }
  };
}
/* ---------- 公開する場所（README の「公開（デプロイ）」） ----------
   SITE：公開ページの URL。リンクを共有したときのプレビュー（index.html の OGP・X のカード）と、学習レポートに付けるリンクに使う。
         OGP の画像は「https://」から始まる URL で書く必要がある。最後は / で終える
   BASE：アプリを置く場所（ベースパス）。ふだんは "./"（相対パス）で、Cloudflare Pages（いちばん上）でも
         GitHub Pages（/dopa-math/ の下）でも、ほかの場所でもそのまま動く。決まった場所に置きたいときだけ "/dopa-math/" のように指定する
   どちらも、ビルドのときに環境変数で切りかえられる（GitHub Actions では、リポジトリの Variables で決める。.github/workflows/deploy.yml）
     例）GitHub Pages：DM_SITE_URL=https://<ユーザー名>.github.io/dopa-math/ DM_BASE=/dopa-math/ npm run build */
export const SITE = process.env.DM_SITE_URL || "https://dopa-math.pages.dev/";
export const BASE = process.env.DM_BASE || "./";
if (!/^https:\/\/[^\s?#]+\/$/.test(SITE)) throw new Error(`DM_SITE_URL は https:// で始まり / で終わる URL にしてください: ${SITE}`);
if (!/^(\.\/|\/([\w.-]+\/)*)$/.test(BASE)) throw new Error(`DM_BASE は "./" か "/" か "/dopa-math/" の形にしてください: ${BASE}`);
function site() {
  return { name: "dopamath-site", transformIndexHtml: { order: "pre", handler: html => html.replaceAll("%SITE%", SITE) } };
}
function exposeForTests() {
  return {
    name: "dopamath-expose-for-tests",
    transform(code, id) {
      if (!id.startsWith(resolve(root, "src")) || !id.endsWith(".js")) return null;
      const acc = [...topNames(code)].map(([n, w]) => `get ${n}(){return ${n}}` + (w ? `,set ${n}(v){${n}=v}` : "")).join(",");
      return { code: `${code}\n;(globalThis.__dmReg||(globalThis.__dmReg=[])).push({${acc}});\n`, map: null };
    }
  };
}

export default defineConfig({
  base: BASE,  // ふだんは相対パス（どこに置いても動く）。上の「公開する場所」を参照
  plugins: process.env.DM_TEST ? [site(), csp(), serviceWorker(), exposeForTests()] : [site(), csp(), serviceWorker()],
  define: { __SITE__: JSON.stringify(SITE) },  // src/share.js の SITE
  build: {
    outDir: process.env.DM_TEST ? "dist-test" : "dist",
    modulePreload: { polyfill: false },  // 古いブラウザ用の先読みの仕組みは fetch を使うので入れない（connect-src 'none'）
    rollupOptions: { input: { main: resolve(root, "index.html"), plus: resolve(root, "plus/index.html") } }
  },
  test: {
    include: ["tests/*.test.js"],  // ブラウザで遊ぶテスト（tests/e2e）は npm run test:e2e で別に動かす
    testTimeout: 600000
  }
});

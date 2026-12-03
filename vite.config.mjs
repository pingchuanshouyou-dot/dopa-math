// Vite の設定：ドパマス（index.html）とドパマス＋（plus/index.html）の2ページをビルドする
import { defineConfig } from "vite";
import { resolve } from "node:path";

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
   GitHub Pages ではヘッダーを付けられないので、ビルドした HTML の <meta> に入れる。
   開発中（npm run dev）は Vite の自動更新が通信を使うので入れない。public/ の保護者向けページにも同じものを書いてある */
export const CSP = [
  "default-src 'self'", "img-src 'self' data:", "style-src 'self'", "script-src 'self'", "connect-src 'none'",
  "font-src 'self'", "media-src 'self'", "manifest-src 'self'", "object-src 'none'", "frame-src 'none'", "worker-src 'none'",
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
  base: "./",  // GitHub Pages の /dopa-math/ の下でも、ほかの場所でも動くように相対パスにする
  plugins: process.env.DM_TEST ? [csp(), exposeForTests()] : [csp()],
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

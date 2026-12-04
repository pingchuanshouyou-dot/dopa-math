// 外と通信しないことを、コードとビルドした結果で確かめる（npm test で動く）
//   ・外のドメインの URL（フォント・CDN・計測・広告など）を読み込んでいない。外への URL は LINE で送るリンクだけ
//   ・通信の関数（fetch・XMLHttpRequest・WebSocket・sendBeacon など）を使っていない
//   ・ビルドした HTML と保護者向けページに Content-Security-Policy が入っていて、直書きの <script>・<style>・style 属性がない
//   ・保護者向けページは、専門家の確認前のたたき台であることがコメントに書いてある
import { describe, test, expect, beforeAll } from "vitest";
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { CSP, SITE } from "../vite.config.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), "dopamath-build-"));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const text = f => /\.(html|js|mjs|css|json|webmanifest|svg|txt)$/.test(f);
const rel = f => path.relative(ROOT, f).startsWith("..") ? path.relative(OUT, f) : path.relative(ROOT, f);

// 外へ出てもよい URL（押したときにページを移るリンクだけ）と、このアプリの公開ページ（OGP・学習レポートに付けるリンク。読み込みはしない）
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const ALLOW = [/^https:\/\/line\.me\/R\/msg\/text\/\?$/, new RegExp("^" + esc(SITE) + "(plus/)?(ogp\\.png)?$")];
// 外のドメインらしきもの：http(s)://… と //example.com/… の形
const URLS = /\b(?:https?:)?\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?[^\s"'`)<>]*/gi;
// ブラウザの中で使えるリンクの書き方（名前空間）で、通信しないもの
const NS = /^https?:\/\/www\.w3\.org\//;
const NET = /\b(fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|importScripts|navigator\.serviceWorker|serviceWorker\.register)/;
// 例外：オフラインで遊ぶための Service Worker。sw.js（src/sw.js とビルドした dist/sw.js）は、同じ場所のファイルを取りに行くための fetch だけ、
// src/pwa.js は Service Worker の登録だけ使ってよい（中身は下のテストで確かめる）
const NET_OK = { "sw.js": /^fetch\s*\($/, "pwa.js": /^(navigator\.serviceWorker|serviceWorker\.register)$/ };
const TRACK = /(google-analytics|googletagmanager|gtag\(|adsbygoogle|doubleclick|facebook\.net|fonts\.googleapis|fonts\.gstatic|cdnjs|jsdelivr|unpkg|cloudflareinsights|hotjar|clarity\.ms|sentry)/i;

const SOURCES = () => [
  "index.html", "plus/index.html",
  ...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public"))
].map(f => path.resolve(ROOT, f)).filter(text);

// コメントは除いて調べる（コメントの中の説明の URL は読み込まれないので）
const strip = (s, f) => f.endsWith(".html") ? s.replace(/<!--[\s\S]*?-->/g, "") : f.endsWith(".css") ? s.replace(/\/\*[\s\S]*?\*\//g, "") : s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");

function scan(files) {
  const bad = [];
  for (const f of files) {
    const s = strip(fs.readFileSync(f, "utf8"), f);
    for (const m of s.match(URLS) || []) if (!NS.test(m) && !ALLOW.some(a => a.test(m))) bad.push(`${rel(f)}: ${m}`);
    const ok = NET_OK[path.basename(f)];
    for (const n of s.match(new RegExp(NET, "g")) || []) if (!ok?.test(n)) bad.push(`${rel(f)}: 通信の関数 ${n}`);
    const k = s.match(TRACK); if (k) bad.push(`${rel(f)}: 計測・広告・外のフォントなど ${k[1]}`);
    if (/@import|url\(\s*["']?(https?:)?\/\//i.test(s)) bad.push(`${rel(f)}: CSS で外のファイルを読む`);
  }
  return bad;
}
function inlineHtml(f) {
  const s = fs.readFileSync(f, "utf8").replace(/<!--[\s\S]*?-->/g, ""), bad = [];
  for (const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/\bsrc=/.test(m[1]) || m[2].trim()) bad.push(`${rel(f)}: 直書きの <script>`);
  if (/<style\b/i.test(s)) bad.push(`${rel(f)}: 直書きの <style>`);
  if (/\sstyle\s*=/i.test(s)) bad.push(`${rel(f)}: style 属性`);
  if (/\son[a-z]+\s*=/i.test(s)) bad.push(`${rel(f)}: onclick などの直書き`);
  for (const m of s.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) if (/^(https?:)?\/\//i.test(m[1]) && !/^https:\/\/line\.me\//.test(m[1])) bad.push(`${rel(f)}: 外のファイル ${m[1]}`);
  const csp = s.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  if (!csp) bad.push(`${rel(f)}: Content-Security-Policy がない`);
  else {
    if (csp[1] !== CSP) bad.push(`${rel(f)}: Content-Security-Policy がほかとちがう`);
    // <meta> は、読み込むもの（script・link）より前にないと効かない
    const at = s.indexOf(csp[0]), first = s.search(/<(script|link)\b/i);
    if (first >= 0 && first < at) bad.push(`${rel(f)}: Content-Security-Policy より前に読み込むものがある`);
  }
  return bad;
}

beforeAll(async () => {
  await build({ root: ROOT, configFile: path.join(ROOT, "vite.config.mjs"), logLevel: "silent", build: { outDir: OUT, emptyOutDir: true } });
}, 60000);

describe("外と通信しない", () => {
  test("Content-Security-Policy の中身", () => {
    for (const d of ["default-src 'self'", "img-src 'self' data:", "style-src 'self'", "script-src 'self'", "connect-src 'none'"]) expect(CSP).toContain(d);
    expect(CSP).not.toMatch(/unsafe-inline|unsafe-eval|\*|https?:/);
  });
  test("ソース（index.html・src・public）に、外の URL・通信の関数・計測や広告・外のフォントがない", () => {
    expect(scan(SOURCES())).toEqual([]);
  });
  test("ビルドした結果（dist）にも、外の URL・通信の関数・計測や広告・外のフォントがない", () => {
    const files = walk(OUT).filter(text);
    expect(files.some(f => f.endsWith(".js"))).toBe(true);
    expect(scan(files)).toEqual([]);
  });
  test("外への URL は、LINE で送るリンク（src/device.js）の1つだけ", () => {
    const hits = SOURCES().flatMap(f => (strip(fs.readFileSync(f, "utf8"), f).match(URLS) || []).filter(m => !NS.test(m)).map(m => `${rel(f)}: ${m}`));
    expect(hits).toEqual(["src/device.js: https://line.me/R/msg/text/?"]);
    expect(fs.readFileSync(path.join(ROOT, "src/device.js"), "utf8")).toMatch(/createElement\("a"\)[\s\S]*rel="noopener noreferrer"/);
  });
  test("ビルドした HTML と保護者向けページに CSP が入っていて、直書きの script・style・style 属性がない", () => {
    const pages = ["index.html", "plus/index.html", "parents.html", "privacy.html", "terms.html"].map(f => path.join(OUT, f));
    expect(pages.filter(f => !fs.existsSync(f)).map(rel)).toEqual([]);
    expect(pages.flatMap(inlineHtml)).toEqual([]);
  });
  test("Service Worker は、同じ場所（このアプリ）のファイルだけをあつかい、外へのリクエストにはさわらない", () => {
    const sw = fs.readFileSync(path.join(OUT, "sw.js"), "utf8");
    // 外（ほかのドメイン）へのリクエストや GET 以外は、何もしないで返す
    expect(sw).toMatch(/if \(r\.method !== "GET" \|\| u\.origin !== self\.location\.origin\) return;/);
    // fetch は2か所：入れておくファイル（下の一覧。どれも同じ場所）を取りに行く所と、入れていない同じ場所のファイルを取りに行く所
    expect(sw.match(/fetch\s*\(/g)).toHaveLength(2);
    expect(sw).toMatch(/await fetch\(new Request\(f, \{ cache: "reload" \}\)\)/);
    expect(sw).toMatch(/return hit \|\| fetch\(r\);/);
    // 入れておくファイルは、どれも同じ場所の相対パス
    const files = JSON.parse(sw.match(/const FILES = (\[.*\]);/)[1]);
    expect(files.every(f => !/^([a-z]+:)?\/\//i.test(f) && !f.startsWith("/"))).toBe(true);
    expect(files.filter(f => /(^|\/)_/.test(f) || f.endsWith("ogp.png"))).toEqual([]);  // _headers・プレビュー画像は入れない
    for (const f of ["./", "plus/", "index.html", "plus/index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]) expect(files).toContain(f);
    expect(files.some(f => /^assets\/.+\.js$/.test(f)) && files.some(f => /^assets\/.+\.css$/.test(f))).toBe(true);
    expect(sw).toMatch(/const VERSION = "[0-9a-f]{12}";/);
  });
  test("src の JS で、innerHTML に style 属性を書いていない（CSP で止められるので data-css を使う）", () => {
    const bad = walk(path.join(ROOT, "src")).filter(f => f.endsWith(".js")).filter(f => /\sstyle="/.test(strip(fs.readFileSync(f, "utf8"), f))).map(rel);
    expect(bad).toEqual([]);
  });
});

describe("配信のときのヘッダー（Cloudflare Pages の public/_headers）", () => {
  const rules = () => {
    const out = {}; let cur = null;
    for (const line of fs.readFileSync(path.join(OUT, "_headers"), "utf8").split("\n")) {
      if (!line.trim() || line.startsWith("#")) continue;
      if (!/^\s/.test(line)) { cur = out[line.trim()] = {}; continue; }
      if (line.trim().startsWith("!")) { cur["!" + line.trim().slice(1).trim()] = true; continue; }  // 上のルールのヘッダーを外す
      const i = line.indexOf(":"); cur[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    return out;
  };
  test("ビルドした結果に入っていて、すべてのページに CSP・nosniff・no-referrer・カメラ／マイク／位置情報なし", () => {
    const all = rules()["/*"];
    expect(all["Content-Security-Policy"]).toBe(CSP + "; frame-ancestors 'none'");
    expect(all["X-Content-Type-Options"]).toBe("nosniff");
    expect(all["Referrer-Policy"]).toBe("no-referrer");
    expect(all["Permissions-Policy"].split(/,\s*/).sort()).toEqual(["camera=()", "geolocation=()", "microphone=()"]);
  });
  test("Service Worker と manifest は毎回確かめる。名前に番号の付いたファイルは長く持つ", () => {
    const r = rules();
    for (const p of ["/sw.js", "/manifest.webmanifest", "/plus/manifest.webmanifest"]) expect(r[p]?.["Cache-Control"], p).toBe("no-cache");
    // Service Worker は sw.js に付いた CSP にしたがうので、sw.js だけは「同じ場所のファイルを取りに行く」ことだけを許す（ほかは全部止める）
    expect(r["/sw.js"]["!Content-Security-Policy"]).toBe(true);
    expect(r["/sw.js"]["Content-Security-Policy"]).toBe("default-src 'none'; connect-src 'self'");
    expect(r["/assets/*"]["Cache-Control"]).toMatch(/immutable/);
  });
});

describe("リンクのプレビュー（OGP・X のカード）", () => {
  const meta = (h, k) => (h.match(new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)">`)) || [])[1];
  const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  test("公開ページの URL は https:// で始まり / で終わる", () => {
    expect(SITE).toMatch(/^https:\/\/[^\s?#]+\/$/);
  });
  for (const [page, dir, name] of [["index.html", "", "ドパマス"], ["plus/index.html", "plus/", "ドパマス＋"]]) test(`${page}：タイトル・説明・画像（1200×630）`, () => {
    const h = fs.readFileSync(path.join(OUT, page), "utf8");
    expect(h).not.toContain("%SITE%");
    expect(meta(h, "og:title")).toMatch(new RegExp("^" + name + "｜"));
    expect(meta(h, "twitter:title")).toBe(meta(h, "og:title"));
    expect(meta(h, "og:description").length).toBeGreaterThan(20);
    expect(meta(h, "twitter:description")).toBe(meta(h, "og:description"));
    expect(meta(h, "description")).toBe(meta(h, "og:description"));
    expect(meta(h, "og:type")).toBe("website");
    expect(meta(h, "og:locale")).toBe("ja_JP");
    expect(meta(h, "og:url")).toBe(SITE + dir);
    expect(meta(h, "og:image")).toBe(SITE + dir + "ogp.png");
    expect(meta(h, "twitter:image")).toBe(meta(h, "og:image"));
    expect(meta(h, "twitter:card")).toBe("summary_large_image");
    expect([meta(h, "og:image:width"), meta(h, "og:image:height")]).toEqual(["1200", "630"]);
    expect(meta(h, "og:image:alt")).toBeTruthy();
    expect(png(path.join(OUT, dir, "ogp.png"))).toEqual([1200, 630]);
  });
});

describe("保護者向けページ", () => {
  const read = f => fs.readFileSync(path.join(ROOT, "public", f), "utf8");
  test("3つとも、法律の専門家による確認前のたたき台であることがコメントに書いてある", () => {
    for (const f of ["parents.html", "privacy.html", "terms.html"]) expect(read(f).match(/<!--[\s\S]*?-->/)[0], f).toMatch(/法律の専門家による確認の前の「たたき台」/);
  });
  test("問い合わせ先はプレースホルダーのまま（公開前に書きかえる）", () => {
    for (const f of ["parents.html", "privacy.html", "terms.html"]) expect(read(f), f).toContain("[連絡先を入れる]");
  });
  test("トップ画面に「保護者の方へ」のリンクがある（ドパマス＋は1つ上の階層を指す）", () => {
    expect(fs.readFileSync(path.join(ROOT, "index.html"), "utf8")).toContain('<a class="forparents" id="toParents" href="parents.html">保護者の方へ</a>');
    expect(fs.readFileSync(path.join(ROOT, "plus/index.html"), "utf8")).toContain('<a class="forparents" id="toParents" href="../parents.html">保護者の方へ</a>');
  });
});

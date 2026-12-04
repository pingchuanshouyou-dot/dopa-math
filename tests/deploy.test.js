// 公開の設定：ベースパス（DM_BASE）と公開ページの URL（DM_SITE_URL）を切りかえてビルドできること（vite.config.mjs）
//   ふだん（Cloudflare Pages）："./"（相対パス）・https://dopa-math.pages.dev/
//   GitHub Pages：DM_BASE=/dopa-math/・DM_SITE_URL=https://<ユーザー名>.github.io/dopa-math/
import { describe, test, expect } from "vitest";
import { build } from "vite";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.resolve(import.meta.dirname, "..");
async function buildWith(env) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "dopamath-deploy-")), keep = {};
  for (const k of ["DM_BASE", "DM_SITE_URL"]) { keep[k] = process.env[k]; if (env[k] == null) delete process.env[k]; else process.env[k] = env[k]; }
  try { await build({ root: ROOT, configFile: path.join(ROOT, "vite.config.mjs"), logLevel: "silent", build: { outDir: out, emptyOutDir: true } }); }
  finally { for (const k in keep) if (keep[k] == null) delete process.env[k]; else process.env[k] = keep[k]; }
  const read = f => fs.readFileSync(path.join(out, f), "utf8");
  const js = fs.readdirSync(path.join(out, "assets")).filter(f => f.endsWith(".js")).map(f => read("assets/" + f)).join("\n");
  return { read, js, out };
}
const srcs = h => [...h.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);

describe("ベースパスと公開ページの URL を切りかえてビルドできる", () => {
  test("ふだん：相対パスなので、どこに置いても動く。公開ページは Cloudflare Pages", async () => {
    const b = await buildWith({});
    const h = b.read("index.html"), p = b.read("plus/index.html");
    // 読み込むファイルは、どれも「/」から始まらない相対パス（ページの移動のリンク parents.html なども）
    for (const s of [...srcs(h), ...srcs(p)].filter(s => !/^https:\/\//.test(s))) expect(s, s).not.toMatch(/^\//);
    expect(srcs(h)).toContain("./manifest.webmanifest");
    expect(h).toContain('<meta property="og:image" content="https://dopa-math.pages.dev/ogp.png">');
    expect(b.js).toMatch(/["`]https:\/\/dopa-math\.pages\.dev\/["`]/);
    expect(fs.existsSync(path.join(b.out, "_headers"))).toBe(true);
  }, 120000);
  test("GitHub Pages：DM_BASE=/dopa-math/ と DM_SITE_URL で、決まった場所に置く形にできる", async () => {
    const b = await buildWith({ DM_BASE: "/dopa-math/", DM_SITE_URL: "https://example-user.github.io/dopa-math/" });
    const h = b.read("index.html"), p = b.read("plus/index.html");
    for (const s of [...srcs(h), ...srcs(p)].filter(s => !/^https:\/\//.test(s) && !s.endsWith(".html"))) expect(s, s).toMatch(/^\/dopa-math\//);
    expect(h).toContain('<meta property="og:url" content="https://example-user.github.io/dopa-math/">');
    expect(p).toContain('<meta property="og:image" content="https://example-user.github.io/dopa-math/plus/ogp.png">');
    expect(b.js).toMatch(/["`]https:\/\/example-user\.github\.io\/dopa-math\/["`]/);
    // Service Worker の一覧は、sw.js の場所からの相対パスのまま（どのベースパスでも同じ）
    expect(b.read("sw.js")).toMatch(/const FILES = \["\.\/","plus\/","assets\//);
  }, 120000);
  test("まちがった形の指定は、ビルドの前に止める", async () => {
    await expect(buildWith({ DM_SITE_URL: "http://example.com" })).rejects.toThrow(/DM_SITE_URL/);
    await expect(buildWith({ DM_BASE: "dopa-math" })).rejects.toThrow(/DM_BASE/);
  }, 120000);
});

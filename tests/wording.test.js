// 画面・文面・説明文に、出してはいけない言葉（tests/banned-words.cjs）が入っていないことを確かめる
import { test, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const BANNED = createRequire(import.meta.url)("./banned-words.cjs");
const ROOT = path.resolve(import.meta.dirname, "..");
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

test("コード・画面・説明文（src・index.html・public・README・CONTRIBUTING・tests・scripts・設定）に出てこない", () => {
  const files = [
    "index.html", "plus/index.html", "README.md", "CONTRIBUTING.md", "package.json", "vite.config.mjs",
    ...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public")), ...walk(path.join(ROOT, "scripts")),
    ...walk(path.join(ROOT, "tests")).filter(f => !f.includes(`${path.sep}shots${path.sep}`))
  ].map(f => path.resolve(ROOT, f)).filter(f => /\.(html|js|cjs|mjs|css|md|json|webmanifest)$/.test(f));
  expect(files.length).toBeGreaterThan(30);
  const hits = files.flatMap(f => { const s = fs.readFileSync(f, "utf8"); return BANNED.filter(w => s.includes(w)).map(w => `${path.relative(ROOT, f)}: ${w}`); });
  expect(hits).toEqual([]);
});

// ドパマス＋（積分）の問題づくり（src/plus/problems.js）のテスト。npm test で動く（Vitest）
// 全部の型 × レベル0〜2 で、シードを固定して作り、数学の正しさを数値で確かめる
//   不定積分：穴に答えを入れた式を数値で微分して、元の関数にもどるか（答え＋1 ではもどらないことも）
//   定積分：  数値積分（シンプソン法）の値と、穴に答えを入れた値が一致するか（答え＋1 では合わないことも）
// 弱体化した問題も同じように確かめ、式の形が変わらないことも見る
import { describe, test, expect } from "vitest";
import { T, build, weaken, shape, chunk, mulberry32 } from "../src/plus/problems.js";

const N = Number(process.env.PLUS_N) || 5000;
const XS = [0.37, 0.81, 1.23, 1.66], h = 1e-5;
const close = (a, b) => Math.abs(a - b) <= 1e-5 * (1 + Math.abs(a) + Math.abs(b));
const okF = (m, A) => { let n = 0; for (const x of XS) { const d = (m.F(x + h, A) - m.F(x - h, A)) / (2 * h), y = m.f(x); if (!isFinite(d) || !isFinite(y) || Math.abs(y) > 1e7) continue; if (!close(d, y)) return false; n++; } return n >= 2; };
const simpson = (f, a, b, n = 4000) => { const w = (b - a) / n; let s = f(a) + f(b); for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * w); return s * w / 3; };
function check(q) {
  const m = q.math;
  if (m.F) return okF(m, q.ans) && !okF(m, q.ans + 1) ? "" : "微分しても元にもどらない";
  const v = simpson(m.f, m.lo, m.hi);
  return close(v, m.val(q.ans)) && !close(v, m.val(q.ans + 1)) ? "" : `数値積分 ${v} と合わない`;
}
// w4_x2exp（∫(x²+px)eˣ）は答えの係数が p−2 と 2−p で決まるので、数字を1〜2にすると符号や項の有無が
// どうしても変わる（p=5 の (x²+3x−3)eˣ → p=1 の (x²−x+1)eˣ）。この型だけは形のチェックから外す
const LINKED = ["w4_x2exp"];
const seedOf = (k, L) => [...k].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261 + L);

describe("ドパマス＋", () => {
  for (const k of Object.keys(T)) for (const L of [0, 1, 2]) {
    test(`${k}（${T[k].n}）レベル${L}：${N.toLocaleString()}問`, () => {
      const rand = mulberry32(seedOf(k, L)), fails = [];
      let made = 0, shapeMiss = 0;
      for (let i = 0; i < N; i++) {
        const q = build(k, L, null, rand);
        if (!q) continue;  // 答えが大きすぎるなどで作り直し（ゲームでは自動で別の問題を作る）
        made++;
        const e = check(q); if (e) fails.push(`${q.text}（答え ${q.ans}）: ${e}`);
        if (!chunk(q.ast)) fails.push(`${q.text}: ヒントで光らせる所がない`);
        if (!Number.isInteger(q.ans)) fails.push(`${q.text}: 答え ${q.ans} が整数でない`);
        const w = weaken(q, rand);
        if (!w) continue;
        const we = check(w); if (we) fails.push(`弱体化後 ${w.text}（答え ${w.ans}）: ${we}`);
        if (shape(w.text) !== shape(q.text)) shapeMiss++;
      }
      expect(made, "ほとんど作り直しになっている").toBeGreaterThan(N * 0.5);
      expect(fails.length, `${fails.length}問で落ちた。例:\n  ${fails.slice(0, 5).join("\n  ")}\n`).toBe(0);
      if (!LINKED.includes(k)) expect(shapeMiss, "弱体化で式の形が変わった").toBeLessThanOrEqual(made * 0.01);
    });
  }
  test("全部の型にヒントの一言がある", () => {
    expect(Object.keys(T).filter(k => !T[k].h)).toEqual([]);
  });
});

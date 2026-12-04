// 途中式（まちがえたときの解説）のテスト。npm test で動く（Vitest）
// 初級・中級・上級の全スキル × レベル0〜2（ドパマス＋は全部の型）で、シードを固定して作った問題の途中式を確かめる
//   ・途中式の最後の値が答えと一致する（弱体化した問題も）
//   ・ドパマス：どの段も「左の式 = 右」が、別に作った計算機で正しい。順番は かっこの中 → 2乗 → 掛け算・割り算 → 足し算・引き算
//   ・ドパマス＋：最後の段は「□ = 答え」
import { describe, test, expect } from "vitest";
import { T, build, weaken, steps, pointFor, courseOf, mulberry32 } from "../src/problems.js";
import * as plus from "../src/plus/problems.js";
import { evaluate } from "./evaluate.js";

const N = Number(process.env.STEPS_N) || 5000;
const seedOf = (k, L) => [...k].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261 + L);
const val = s => { const { v } = evaluate(s); return v.n / v.d; };
// かっこの中に演算子がある所（(4 − 5) など）。数だけのかっこ (−2) は除く
const opParen = s => (s.match(/\(([^()]* [+−×÷] [^()]*)\)/) || [])[1];
const hasOp = (s, ops) => ops.some(o => s.includes(` ${o} `));

function checkSteps(q) {
  const bad = [], st = q.steps;
  if (!st?.length) return ["途中式がない"];
  if (st.at(-1).v !== q.ans) bad.push(`最後の値 ${st.at(-1).v} が答え ${q.ans} とちがう`);
  const last = st.at(-1).t.split(" = ").at(-1);
  if (val(last) !== q.ans) bad.push(`最後の段の右側「${last}」が答えになっていない`);
  for (const s of st) {
    const [l, r, more] = s.t.split(" = ");
    if (more !== undefined || !r) { bad.push(`「${s.t}」が「式 = 結果」の形でない`); continue; }
    try { if (Math.abs(val(l) - val(r)) > 1e-9) bad.push(`「${s.t}」の計算がちがう`); }
    catch (e) { bad.push(`「${s.t}」が読めない: ${e.message}`); }
    if (!s.h.includes(" = ")) bad.push(`「${s.t}」の表示に = がない`);
  }
  // 計算の順番：最初の段は、かっこの中 → 2乗 → 掛け算・割り算 の順に、先にやる所から
  const first = st[0].t.split(" = ")[0], p = opParen(q.text);
  if (p) { if (first !== p) bad.push(`かっこの中（${p}）より先に「${first}」を計算している`); }
  else if (q.text.includes("^")) { if (!first.includes("^")) bad.push(`2乗より先に「${first}」を計算している`); }
  else if (hasOp(q.text, ["×", "÷"]) && hasOp(q.text, ["+", "−"]) && hasOp(first, ["+", "−"])) bad.push(`掛け算・割り算より先に「${first}」を計算している`);
  return bad;
}

describe("ドパマスの途中式", () => {
  for (const k of Object.keys(T)) for (const L of [0, 1, 2]) {
    test(`${k}（${courseOf(+k[1] - 1)}・${T[k].n}）レベル${L}：${N.toLocaleString()}問`, () => {
      const rand = mulberry32(seedOf(k, L)), fails = [];
      for (let i = 0; i < N; i++) {
        let q = null; try { q = build(k, L, null, rand); } catch (e) { continue; }
        if (!q) continue;
        const bad = checkSteps(q);
        const w = weaken(q, rand); if (w) bad.push(...checkSteps(w).map(b => `弱体化後 ${w.text}: ${b}`));
        if (bad.length) fails.push(`${q.text} = ${q.ans} … ${bad.join(" / ")}`);
      }
      expect(fails.length, `${fails.length}問で落ちた。例:\n  ${fails.slice(0, 5).join("\n  ")}\n`).toBe(0);
    });
  }
  test("例：(−2) × 4 + 8 ÷ (−2) は、掛け算 → 割り算 → 足し算 の3段", () => {
    const n = v => ({ t: "n", v: { n: v, d: 1 }, f: "i" }), b = (op, l, r) => ({ t: "b", op, l, r });
    const s = steps(b("+", b("×", n(-2), n(4)), b("÷", n(8), n(-2))));
    expect(s.map(x => x.t)).toEqual(["(−2) × 4 = −8", "8 ÷ (−2) = −4", "−8 + (−4) = −12"]);
    expect(s.at(-1).v).toBe(-12);
  });
  test("例：(−2) × (4 − 5) は、かっこの中から", () => {
    const n = v => ({ t: "n", v: { n: v, d: 1 }, f: "i" }), b = (op, l, r) => ({ t: "b", op, l, r });
    expect(steps(b("×", n(-2), { t: "p", e: b("−", n(4), n(5)) })).map(x => x.t)).toEqual(["4 − 5 = −1", "(−2) × (−1) = 2"]);
  });
  test("例：マイナスを引く・分数で割るときは、書きかえる段が入る", () => {
    const n = (v, d = 1) => ({ t: "n", v: { n: v, d }, f: d === 1 ? "i" : "f" }), b = (op, l, r) => ({ t: "b", op, l, r });
    expect(steps(b("−", n(2), n(-8))).map(x => x.t)).toEqual(["2 − (−8) = 2 + 8", "2 + 8 = 10"]);
    expect(steps(b("÷", n(-8, 3), n(4, 3))).map(x => x.t)).toEqual(["(−8/3) ÷ 4/3 = (−8/3) × 3/4", "(−8/3) × 3/4 = −2"]);
  });
  test("全部のスキルに「ここがポイント」の一言がある", () => {
    expect(Object.keys(T).filter(k => !pointFor({ tpl: k }))).toEqual([]);
  });
  test("コースは World 1〜2 が初級、3〜4 が中級、5 が上級", () => {
    expect([0, 1, 2, 3, 4].map(courseOf)).toEqual(["初級", "初級", "中級", "中級", "上級"]);
  });
});

describe("ドパマス＋の途中式", () => {
  for (const k of Object.keys(plus.T)) for (const L of [0, 1, 2]) {
    test(`${k}（${plus.T[k].n}）レベル${L}：${(N / 5).toLocaleString()}問`, () => {
      const rand = mulberry32(seedOf(k, L)), fails = [];
      for (let i = 0; i < N / 5; i++) {
        const q = plus.build(k, L, null, rand); if (!q) continue;
        for (const x of [q, plus.weaken(q, rand)]) {
          if (!x) continue;
          const st = x.steps, bad = [];
          if (st.length < 2) bad.push("途中式が1段しかない");
          if (st.at(-1)?.v !== x.ans) bad.push(`最後の値 ${st.at(-1)?.v} が答え ${x.ans} とちがう`);
          if (!/^□ = /.test(st.at(-1)?.t || "")) bad.push("最後の段が「□ = 答え」でない");
          if (!st.at(-1)?.t.endsWith(" = " + String(x.ans).replace("-", "−")) && !st.at(-1)?.t.endsWith("= " + String(x.ans).replace("-", "−"))) bad.push(`最後の段「${st.at(-1)?.t}」が答えで終わっていない`);
          if (st.some(s => !s.t || /undefined|NaN/.test(s.t))) bad.push("空の段か undefined がある");
          if (bad.length) fails.push(`${x.text}（答え ${x.ans}）… ${bad.join(" / ")}`);
        }
      }
      expect(fails.length, `${fails.length}問で落ちた。例:\n  ${fails.slice(0, 5).join("\n  ")}\n`).toBe(0);
    });
  }
  test("全部の型に「ここがポイント」の一言がある", () => {
    expect(Object.keys(plus.T).filter(k => !plus.pointFor({ tpl: k }) || plus.pointFor({ tpl: k }).startsWith("💡"))).toEqual([]);
  });
});

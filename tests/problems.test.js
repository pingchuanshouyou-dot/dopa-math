// 問題づくり（src/problems.js）のテスト。npm test で動く（Vitest）
// 初級・中級・上級の全スキル × 全レベル（0〜2）で、乱数のシードを固定して 5万問ずつ作り、全問を確かめる
//   初級 = World 1〜2（カッコなしの加減・カッコ付きの加減と掛け算入門）
//   中級 = World 3〜4（正負の掛け算・割り算・2乗・四則混合）
//   上級 = World 5（分数と総まとめ）
// 落ちたときは、どのスキル・レベルの、どの式で落ちたかを最大5問まで表示する
import { describe, test, expect } from "vitest";
import { T, WORLDS, build, weaken, shape, mulberry32 } from "../src/problems.js";

const N = Number(process.env.PROBLEMS_N) || 50000;
const LEVELS = [0, 1, 2];

/* ---------- problems.js とは別に作った、小さな式の計算機 ----------
   使えるもの：整数・分数の数（3/4）・＋ − × ÷・かっこ・2乗（^2）。eval は使わない。
   分数は約分した {n, d} で正確に計算する。割り算のたびに「割り切れたか」「0で割っていないか」を記録する */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const R = (n, d = 1) => { if (d === 0) throw new Error("分母が0"); if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
function evaluate(s) {
  const tk = s.match(/\d+\/\d+|\d+|[()+−×÷^]|\S/g) || [];
  let i = 0;
  const divs = [];  // 割り算ごとの { 割り切れた, 0で割った }
  const peek = () => tk[i], eat = t => { if (tk[i] !== t) throw new Error(`「${t}」があるはずの所に「${tk[i] ?? "終わり"}」`); i++; };
  function atom() {
    const t = tk[i++];
    if (t === "(") { const v = sum(); eat(")"); return v; }
    if (/^\d+\/\d+$/.test(t)) { const [a, b] = t.split("/").map(Number); return R(a, b); }
    if (/^\d+$/.test(t)) return R(+t);
    throw new Error(`読めない記号「${t ?? "終わり"}」`);
  }
  function power() { let v = atom(); while (peek() === "^") { i++; const e = +tk[i++]; v = R(v.n ** e, v.d ** e); } return v; }
  function unary() {
    if (peek() === "−") { i++; const v = unary(); return R(-v.n, v.d); }
    if (peek() === "+") { i++; return unary(); }
    return power();
  }
  function product() {
    let v = unary();
    while (peek() === "×" || peek() === "÷") {
      const op = tk[i++], r = unary();
      if (op === "×") v = R(v.n * r.n, v.d * r.d);
      else { const zero = r.n === 0; v = zero ? { n: NaN, d: 1 } : R(v.n * r.d, v.d * r.n); divs.push({ exact: !zero && v.d === 1, zero }); }
    }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() === "+" || peek() === "−") { const op = tk[i++], r = product(); v = op === "+" ? R(v.n * r.d + r.n * v.d, v.d * r.d) : R(v.n * r.d - r.n * v.d, v.d * r.d); }
    return v;
  }
  const v = sum();
  if (i !== tk.length) throw new Error(`式の後ろに余り「${tk.slice(i).join("")}」`);
  return { v, divs };
}

/* ---------- 式を読むための部品 ---------- */
const nums = s => (s.match(/\d+\/\d+|\d+/g) || []);                     // 数（分数は「3/4」のまま）
const ints = s => (s.match(/\d+/g) || []).map(Number);                  // 分数もばらした数字
const top = s => {                                                        // かっこの外にある演算子
  const out = []; let d = 0;
  for (const m of s.matchAll(/[()]| ([+−×÷]) /g)) { if (m[0] === "(") d++; else if (m[0] === ")") d--; else if (!d) out.push(m[1]); }
  return out;
};
const negs = s => (s.match(/\(−\d/g) || []).length + (/^−\d/.test(s) ? 1 : 0);  // マイナスの数の個数
const fracs = s => (s.match(/\d+\/\d+/g) || []);
const opsOf = s => (s.match(/ [+−×÷] /g) || []).map(x => x.trim());

/* ---------- 3) スキル名どおりか ----------
   スキル名に書いてあること（答えがマイナス・マイナスから始まる・3つの数・同じ符号・片方がマイナス…）を、式の形で確かめる */
const SKILL = {
  a1_negans: (s, a) => /^\d+ − \d+$/.test(s) && a < 0 || "「正の数 − 正の数」で答えがマイナスになっていない",
  a1_negstart: s => /^−\d+ [+−] \d+$/.test(s) || "マイナスから始まる2つの数の加減になっていない",
  a1_rush: s => /^−?\d+ [+−] \d+$/.test(s) || "カッコなしの2つの数の加減になっていない",
  a1_three: s => /^\d+ [+−] \d+ [+−] \d+$/.test(s) || "カッコなしの3つの数の加減になっていない",
  a1_threeneg: s => /^−\d+ [+−] \d+ [+−] \d+$/.test(s) || "マイナスから始まる3つの数の加減になっていない",
  a1_long: s => /^−?\d+ [+−] \d+ [+−] \d+$/.test(s) || "カッコなしの3つの数の加減になっていない",
  a2_same: s => /^\((\+|−)\d+\) \+ \(\1\d+\)$/.test(s) || "同じ符号どうしのカッコ付き足し算になっていない",
  a2_diff: s => /^\(([+−])\d+\) \+ \((?!\1)[+−]\d+\)$/.test(s) || "ちがう符号どうしのカッコ付き足し算になっていない",
  a2_addsub: s => /^\([+−]\d+\) [+−] \([+−]\d+\)$/.test(s) || "カッコ付きの足し算・引き算になっていない",
  a2_subneg: s => /^(\d+|\(−\d+\)) − \(−\d+\)$/.test(s) || "「− (−数)」の形になっていない",
  a2_mul1: s => /^\(?−?\d+\)? × \(?−?\d+\)?$/.test(s) && negs(s) === 1 || "片方だけマイナスの掛け算になっていない",
  a2_mul2: s => /^\(?−?\d+\)? × \(?−?\d+\)?$/.test(s) && negs(s) >= 1 && Math.max(...ints(s)) <= 5 || "1〜5の段の、マイナス入りの掛け算になっていない",
  a3_mul1: s => /^\(?−?\d+\)? × \(?−?\d+\)?$/.test(s) && negs(s) === 1 || "片方だけマイナスの掛け算になっていない",
  a3_mul2: s => /^\(?−?\d+\)? × \(?−?\d+\)?$/.test(s) && negs(s) >= 1 && Math.max(...ints(s)) <= 9 || "九九の範囲の、マイナス入りの掛け算になっていない",
  a3_div: s => /^\(?−?\d+\)? ÷ \(?−?\d+\)?$/.test(s) && negs(s) >= 1 || "マイナス入りの割り算になっていない",
  a3_md0: s => opsOf(s).length === 1 && /[×÷]/.test(opsOf(s)[0]) || "掛け算か割り算1つの式になっていない",
  a3_pow: s => /^(\(−\d+\)\^2|−\d+\^2|\d+\^2)$/.test(s) || "2乗の式になっていない",
  a3_three: s => opsOf(s).join() === "×,×" || "3つの数の掛け算になっていない",
  a4_mulplus: s => top(s).join() === "×,+" || "「掛け算 ＋ 数」になっていない",
  a4_mulminus: s => top(s).join() === "×,−" || "「掛け算 − 数」になっていない",
  a4_mulback: s => /^[+−],×$/.test(top(s).join()) || "「数 ± 掛け算」になっていない",
  a4_div: s => /^÷,[+−]$/.test(top(s).join()) || "「割り算 ± 数」になっていない",
  a4_divback: s => /^[+−],÷$/.test(top(s).join()) || "「数 ± 割り算」になっていない",
  a4_par: s => /\(−?\d+ [+−] \d+\)/.test(s) && top(s).join() === "×" || "「(加減) × 数」の形になっていない",
  a5_fplus: s => top(s).join() === "+" && fracs(s).length === 2 && new Set(fracs(s).map(f => f.split("/")[1])).size === 1 || "同じ分母の分数の足し算になっていない",
  a5_fminus: s => top(s).join() === "−" && fracs(s).length === 2 && new Set(fracs(s).map(f => f.split("/")[1])).size === 1 || "同じ分母の分数の引き算になっていない",
  a5_fmul: s => top(s).join() === "×" && fracs(s).length === 1 || "分数 × 整数 になっていない",
  a5_fdiv: s => top(s).join() === "÷" && /÷ \(?−?\d+\/\d+\)?$/.test(s) || "分数で割る割り算になっていない",
  a5_final: s => /\^2/.test(s) && /×/.test(s) || "2乗と掛け算のまとめになっていない"
};

/* ---------- 4) 数の大きさ ----------
   初級：すべて1桁。中級：1桁が中心（数の8割以上が1桁。2桁は割られる数だけで、九九の範囲 81 まで）。
   上級：2桁も出る（問題の3%以上。分数の分子で 11〜14 など）が、20 まで。World 5 は分数に集中するため、わざと小さい数にしてある */
const COURSES = [
  { name: "初級", worlds: [0, 1], size: s => ints(s).every(n => n <= 9) || "2桁の数がある" },
  { name: "中級", worlds: [2, 3], size: s => { const big = ints(s).filter(n => n >= 10); return big.length <= 1 && big.every(n => n <= 81) || "2桁の数が多すぎるか、81 をこえている"; } },
  { name: "上級", worlds: [4], size: s => ints(s).every(n => n <= 20) || "20 をこえる数がある" }
];

/* ---------- 5) マイナスの書き方がそろっているか ----------
   ・マイナスの記号はいつも「−」（半角の - は使わない）
   ・演算子の前後には空白（a − b）。数につくマイナスは空白なし（−3）
   ・2つ目からの負の数は必ずカッコに入れる：(−2) × 4 + 8 ÷ (−2)。カッコなしの −3 は式やカッコの先頭か、−4² のような2乗の前だけ
   ・正の数に＋を付けるときもカッコに入れる：(+3) */
function notation(s) {
  if (s.includes("-")) return "半角の - を使っている";
  if (/[+−×÷](?! )|(?<! )[×÷]/.test(s.replace(/^−|\(−|\(\+/g, "").replace(/ [+−×÷] /g, ""))) return "演算子の前後に空白がない";
  // 数につくマイナス（後ろが数字）が、式の先頭・「(」の直後・空白の直後のどこにあるか
  for (const m of s.matchAll(/([^ ]?)( ?)−(?=\d)/g)) {
    const before = s.slice(0, m.index + m[1].length + m[2].length);
    const atStart = before === "" || before.endsWith("(");
    if (!atStart) return `2つ目からの負の数がカッコに入っていない（「${s.slice(m.index, m.index + 6)}」）`;
  }
  for (const m of s.matchAll(/\(([+−])(\d+(\/\d+)?)(\)|\^| )/g)) {
    if (m[1] === "+" && m[4] !== ")") return "(+3) の書き方になっていない";
  }
  if (/ [+−×÷] \+\d/.test(s)) return "正の数の＋がカッコに入っていない";
  return true;
}

/* ---------- 1問ずつのチェック ---------- */
function check(q, k, course) {
  const s = q.text, bad = [];
  let e;
  try { e = evaluate(s); } catch (err) { return [`読めない: ${err.message}`]; }
  // 1) 別の計算機で計算した値と答えが一致する
  if (e.v.d !== 1 || e.v.n !== q.ans) bad.push(`答え ${q.ans} が計算結果 ${e.v.d === 1 ? e.v.n : e.v.n + "/" + e.v.d} とちがう`);
  // 2) 割り算は割り切れて、0で割らない。答えは整数
  if (e.divs.some(d => d.zero)) bad.push("0で割っている");
  else if (e.divs.some(d => !d.exact)) bad.push("割り切れない割り算がある");
  if (!Number.isInteger(q.ans)) bad.push("答えが整数でない");
  else if (String(q.ans).length > 4) bad.push("答えが長すぎてテンキーで打ちにくい");
  // 3) スキル名どおり
  const sk = SKILL[k](s, q.ans); if (sk !== true) bad.push(sk);
  // 4) 数の大きさ
  const sz = course.size(s); if (sz !== true) bad.push(sz);
  // 5) マイナスの書き方
  const nt = notation(s); if (nt !== true) bad.push(nt);
  return bad;
}
// 6) 弱体化（「間違いの選択肢」のかわり）：数字だけ小さくした問題も、答えが正しく、式の形（符号・かっこ・演算子の並び）が同じ
function checkWeak(q, w) {
  // もとから一番小さい数（2 × (−2) など）のときは弱体化しない（ゲームでも回数を使わない）。それ以外で弱体化できないのはおかしい
  if (!w) return Math.max(...ints(q.text)) <= 4 ? [] : ["数が大きいのに弱体化できない"];
  const bad = [];
  let e; try { e = evaluate(w.text); } catch (err) { return [`弱体化後が読めない: ${w.text}`]; }
  if (e.v.d !== 1 || e.v.n !== w.ans) bad.push(`弱体化後 ${w.text} の答え ${w.ans} がちがう`);
  if (e.divs.some(d => d.zero || !d.exact)) bad.push(`弱体化後 ${w.text} の割り算が割り切れない`);
  if (shape(w.text) !== shape(q.text)) bad.push(`弱体化で式の形が変わった → ${w.text}`);
  if (w.text === q.text) bad.push("弱体化しても同じ式");
  return bad;
}

// スキル名とレベルから決まるシード（何回動かしても同じ問題が出る）
const seedOf = (k, L) => [...k].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261 + L);

for (const course of COURSES) {
  const skills = Object.keys(T).filter(k => course.worlds.some(w => k.startsWith(`a${w + 1}_`)));
  describe(course.name, () => {
    const all = { n: 0, two: 0, nums: 0, one: 0 };  // コース全体の数の大きさ（4の割合のチェック用）
    for (const k of skills) for (const L of LEVELS) {
      test(`${k}（${T[k].n}）レベル${L}：${N.toLocaleString()}問`, () => {
        const rand = mulberry32(seedOf(k, L)), fails = [];
        let made = 0;
        for (let i = 0; i < N; i++) {
          let q = null;
          try { q = build(k, L, null, rand); } catch (err) { fails.push(`作れない: ${err.message}`); continue; }
          if (!q) continue;  // 答えが整数にならないなどで作り直し（ゲームでは自動で別の問題を作る）
          made++;
          const ns = ints(q.text);
          all.n++; all.nums += ns.length; all.one += ns.filter(x => x <= 9).length; if (ns.some(x => x >= 10)) all.two++;
          const bad = [...check(q, k, course), ...checkWeak(q, weaken(q, rand))];
          if (bad.length) fails.push(`${q.text} = ${q.ans} … ${bad.join(" / ")}`);
        }
        expect(made, "ほとんど作り直しになっている").toBeGreaterThan(N * 0.9);
        expect(fails.length, `${fails.length}問で落ちた。例:\n  ${fails.slice(0, 5).join("\n  ")}\n`).toBe(0);
      });
    }
    test(`${course.name}の数の大きさの割合`, () => {
      const twoRate = all.two / all.n, oneRate = all.one / all.nums;
      if (course.name === "初級") expect(twoRate, "初級に2桁の数が出ている").toBe(0);
      if (course.name === "中級") expect(oneRate, `中級の数のうち1桁は ${(oneRate * 100).toFixed(1)}%（8割以上のはず）`).toBeGreaterThanOrEqual(0.8);
      if (course.name === "上級") expect(twoRate, `上級で2桁の数が入る問題は ${(twoRate * 100).toFixed(1)}%（3%以上のはず）`).toBeGreaterThanOrEqual(0.03);
    });
  });
}

describe("全体", () => {
  test("初級・中級・上級で、すべてのスキルを確かめている", () => {
    const all = new Set(WORLDS.flatMap(W => W.st.flatMap(s => s.t)));
    expect([...all].filter(k => !SKILL[k])).toEqual([]);
    expect(Object.keys(T).sort()).toEqual([...all].sort());
  });
  test("同じシードなら同じ問題、ちがうシードならちがう問題", () => {
    const a = mulberry32(1), b = mulberry32(1), c = mulberry32(2);
    const make = r => Array.from({ length: 20 }, () => build("a4_par", 2, null, r).text).join();
    expect(make(a)).toBe(make(b));
    expect(make(mulberry32(1))).not.toBe(make(c));
  });
  test("小さな計算機そのものが正しい（かっこ・2乗・分数・符号）", () => {
    const v = s => { const { v } = evaluate(s); return v.d === 1 ? v.n : `${v.n}/${v.d}`; };
    expect(v("(−2) × 4 + 8 ÷ (−2)")).toBe(-12);
    expect(v("−4^2")).toBe(-16);
    expect(v("(−4)^2 − (−4) × (−3)")).toBe(4);
    expect(v("7/2 + (−3/2)")).toBe(2);
    expect(v("(−4/5) ÷ (−2/5)")).toBe(2);
    expect(v("(3 − 5) × (−2)")).toBe(4);
    expect(v("1 ÷ 3")).toBe("1/3");
    expect(evaluate("6 ÷ 0").divs[0].zero).toBe(true);
    expect(() => evaluate("(1 + 2")).toThrow();
  });
  test("マイナスの書き方のチェックそのものが正しい", () => {
    for (const ok of ["(−2) × 4 + 8 ÷ (−2)", "−4 + 7", "−4^2", "(−3 + 4) × 2", "(+3) + (−2)", "−1/3 − 5/3"]) expect(notation(ok), ok).toBe(true);
    for (const ng of ["4 × −2", "4 + −2", "4 - 2", "4×2", "(−2)×4", "3 + +2"]) expect(notation(ng), ng).not.toBe(true);
  });
});

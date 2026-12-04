// スキルごとの正答率（src/learner.js）のテスト。npm test で動く（Vitest）
import { test, expect } from "vitest";
import { addResult, accuracy, suggestLevel, RECENT, MIN_TRIES, addDay, report, dayOf, DAYS_KEEP } from "../src/learner.js";

const play = (stats, skill, oks) => oks.reduce((s, ok) => addResult(s, skill, ok), stats);

test("正解・まちがいを数えて、最近の正答率を出す。もとの記録は変えない", () => {
  const a = {}, b = play(a, "a1_negans", [true, true, false, true]);
  expect(a).toEqual({});
  expect(b.a1_negans).toEqual({ n: 4, ok: 3, last: [1, 0, 1, 1] });
  expect(accuracy(b, "a1_negans")).toBe(0.75);
  expect(accuracy(b, "a2_same")).toBe(null);
});
test(`最近の ${RECENT} 問だけで正答率を出す（昔の苦手を引きずらない）`, () => {
  const s = play({}, "k", [...Array(30).fill(false), ...Array(RECENT).fill(true)]);
  expect(s.k.n).toBe(30 + RECENT);
  expect(s.k.last.length).toBe(RECENT);
  expect(accuracy(s, "k")).toBe(1);
});
test("難しさの提案：9割以上で1つ上、6割未満で1つ下、答えが少ないうちは変えない。0〜2 の外には出ない", () => {
  expect(suggestLevel(play({}, "k", Array(MIN_TRIES - 1).fill(true)), "k", 1)).toBe(1);
  expect(suggestLevel(play({}, "k", Array(10).fill(true)), "k", 1)).toBe(2);
  expect(suggestLevel(play({}, "k", Array(10).fill(true)), "k", 2)).toBe(2);
  expect(suggestLevel(play({}, "k", Array(10).fill(false)), "k", 1)).toBe(0);
  expect(suggestLevel(play({}, "k", Array(10).fill(false)), "k", 0)).toBe(0);
  expect(suggestLevel(play({}, "k", [true, true, true, false, true, true, true, false, true, true]), "k", 1)).toBe(1);
});

/* ---------- 日別の学習記録と、今日の学習レポート ---------- */
const day = (days, date, course, skill, oks) => oks.reduce((d, ok) => addDay(d, date, course, skill, ok), days);
test("日別の記録：日付・コースごとに、問題数・正解数・スキル別の出題数と正答数を持つ。もとの記録は変えない", () => {
  const a = [], b = day(a, "2026-12-03", "中級", "a3_div", [true, false, true]), c = day(b, "2026-12-03", "初級", "a1_negans", [true]);
  expect(a).toEqual([]);
  expect(b).toEqual([{ date: "2026-12-03", course: "中級", n: 3, ok: 2, sk: { a3_div: { n: 3, ok: 2 } } }]);
  expect(c.length).toBe(2);
  expect(Object.keys(c[1]).sort()).toEqual(["course", "date", "n", "ok", "sk"]);  // 人がわかる情報は入らない
});
test(`日別の記録は ${DAYS_KEEP} 日分だけ残す`, () => {
  const d = day(day([], "2026-01-01", "初級", "k", [true]), "2026-12-03", "初級", "k", [true]);
  expect(d.map(x => x.date)).toEqual(["2026-12-03"]);
});
test("日付はその端末の日付で YYYY-MM-DD", () => {
  expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});
test("今日の学習レポート：問題数・正解率、伸びたスキル（前より上がった）、もう少しのスキル（8割未満）", () => {
  let d = day([], "2026-12-02", "中級", "a3_div", [false, false, true, false]);       // 前の日は 25%
  d = day(d, "2026-12-03", "中級", "a3_div", [true, true, true, false]);               // 今日は 75% → 伸びた
  d = day(d, "2026-12-03", "中級", "a3_pow", [true, false, false]);                    // 今日は 33% → もう少し
  d = day(d, "2026-12-03", "中級", "a3_mul1", [true]);                                 // 1問だけ → どちらにも出さない
  d = day(d, "2026-12-03", "初級", "a1_negans", [true, true, true]);                   // 前の記録なしで 100% → 伸びた
  const r = report(d, "2026-12-03");
  expect(r.n).toBe(11); expect(r.ok).toBe(8);
  expect(r.up.map(x => x.skill)).toEqual(["a3_div", "a1_negans"]);
  expect(r.up[0].pre).toBe(0.25);
  expect(r.low.map(x => x.skill)).toEqual(["a3_pow"]);
});
test("今日まだ解いていなければ、レポートは空", () => {
  const r = report(day([], "2026-12-02", "中級", "a3_div", [true, true]), "2026-12-03");
  expect(r).toEqual({ n: 0, ok: 0, acc: null, up: [], low: [] });
});

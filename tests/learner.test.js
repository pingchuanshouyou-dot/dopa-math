// スキルごとの正答率（src/learner.js）のテスト。npm test で動く（Vitest）
import { test, expect } from "vitest";
import { addResult, accuracy, suggestLevel, RECENT, MIN_TRIES } from "../src/learner.js";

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

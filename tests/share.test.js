// 今日の学習レポートの文面（src/share.js）。保護者に見せる短い文で、名前や端末を見分ける番号が入らないこと
import { describe, test, expect } from "vitest";
import { reportText, todayReport } from "../src/share.js";

// 文面は、これと完全に同じ形だけ（数字以外の中身が入る場所がない）
const FORM = /^今日は(ドパマス|ドパマス＋)で\d+問、正解率\d+％。最大\d+コンボ！$/;

describe("学習レポートの文面", () => {
  test("例：「今日はドパマスで○問、正解率○％。最大○コンボ！」", () => {
    expect(reportText("ドパマス", { n: 24, acc: 92, combo: 8 })).toBe("今日はドパマスで24問、正解率92％。最大8コンボ！");
    expect(reportText("ドパマス＋", { n: 12, acc: 100, combo: 12 })).toBe("今日はドパマス＋で12問、正解率100％。最大12コンボ！");
  });
  test("今日の記録から、問題数・正解率・最大コンボを数える", () => {
    expect(todayReport([{ n: 12, ok: 11, miss: 1, combo: 7 }, { n: 12, ok: 12, miss: 0, combo: 12 }, { n: 5, ok: 2, combo: 1 }])).toEqual({ n: 29, acc: 86, combo: 12 });
    expect(todayReport([])).toEqual({ n: 0, acc: 0, combo: 0 });
  });
  test("名前・端末の番号などが記録に入っていても、文面には入らない（ランダムに1万通り）", () => {
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const NAMES = ["まひろ", "たろう", "Taro", "山田花子", "user_01", "1234", "📱iPhone"];
    for (let i = 0; i < 10000; i++) {
      const name = NAMES[i % NAMES.length], id = "dev-" + Math.floor(rnd() * 1e9).toString(36);
      const recs = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => {
        const n = Math.floor(rnd() * 30), ok = Math.floor(rnd() * (n + 1));
        return { n, ok, miss: n - ok, combo: Math.floor(rnd() * (ok + 1)), name, id, deviceId: id, st: "1-1", at: Date.now() };
      });
      const r = todayReport(recs);
      expect(Object.keys(r).sort()).toEqual(["acc", "combo", "n"]);
      // 名前や番号を数のところに入れようとしても、数にしかならない
      for (const t of [reportText(i % 2 ? "ドパマス" : "ドパマス＋", r), reportText("ドパマス", { n: name, acc: id, combo: r.combo })]) {
        expect(t).toMatch(FORM);
        if (!/^\d+$/.test(name)) expect(t).not.toContain(name);
        expect(t).not.toContain(id);
      }
    }
  });
});

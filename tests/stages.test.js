// ステージの出題（ドパマス・ドパマス＋）のテスト。npm test で動く（Vitest）
// ゲームと同じ順・同じレベルで、全ステージを何回も出題してみる
import { describe, test, expect } from "vitest";
import * as dopa from "../src/problems.js";
import * as plus from "../src/plus/problems.js";

// ゲームと同じ決め方のレベル（通常ステージは 4問ごと、ボスは HP の減り方の代わりに問題の進み具合で）
const levelOf = (s, k, N, st) => Math.min(2, (s === 3 || s === 6 ? Math.floor(k / N * 3) + (s === 6 ? 1 : 0) : (k < 4 ? 0 : k < 8 ? 1 : 2)) + (st.L || 0));

for (const [name, P] of [["ドパマス", dopa], ["ドパマス＋", plus]]) {
  describe(name, () => {
    test("1回のステージで同じ式は出ない（通常12問・ボスは最長30問を、全ステージ100回ずつ）", () => {
      const rand = P.mulberry32(7), dup = [];
      P.WORLDS.forEach((W, w) => W.st.forEach((st, s) => {
        const N = s === 3 || s === 6 ? 30 : 12;
        for (let run = 0; run < 100; run++) {
          const seen = new Set();
          for (let k = 0; k < N; k++) {
            const q = P.makeQ(st.alt ? [st.t[k % st.t.length]] : st.t, levelOf(s, k, N, st), seen, rand);
            if (seen.has(q.text)) dup.push(`${w + 1}-${s + 1} ${q.text}`);
            seen.add(q.text);
          }
        }
      }));
      expect([...new Set(dup)].slice(0, 8)).toEqual([]);
    });
    test("ステージ後半（レベル2）は前半（レベル0）より大きい数が出る", () => {
      const rand = P.mulberry32(3), sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";
      const avg = (k, L) => { let t = 0, n = 0; for (let i = 0; i < 500; i++) { const q = P.build(k, L, null, rand); if (!q) continue; n++; t += Math.max(0, ...(q.text.replace(/[⁰-⁹¹²³]/g, c => sup.indexOf(c)).match(/\d+/g) || [0]).map(Number)); } return t / n; };
      const bad = Object.keys(P.T).filter(k => avg(k, 2) < avg(k, 0));
      expect(bad).toEqual([]);
    });
  });
}

describe("ドパマスのヒント", () => {
  const rand = dopa.mulberry32(11);
  const find = (k, ok) => { for (let i = 0; i < 500; i++) { const q = dopa.build(k, 1, null, rand); const h = dopa.chunk(q.ast); if (h && ok(q)) return [q.text, dopa.text(h)]; } };
  test("掛け算があれば掛け算を、カッコがあればカッコの中を、−4² なら 4² を光らせる", () => {
    const mul = find("a4_mulplus", () => true), par = find("a4_par", () => true), pow = find("a3_pow", q => q.text[0] === "−");
    expect(mul[1], mul[0]).toMatch(/×/);
    expect(par[1].startsWith("("), par[0]).toBe(true);
    expect(pow[1].startsWith("−"), pow[0]).toBe(false);
  });
});

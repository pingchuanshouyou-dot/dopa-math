/* Dopa-Math スキルごとの正答率と、難しさの決め方。
   スキル = 問題の型（src/problems.js の T のキー。例：a1_negans「答えがマイナスになる引き算」）。
   記録は「最近の答え」を新しい順に RECENT 個まで持つ（昔の苦手をいつまでも引きずらないように）。
   addResult・accuracy・suggestLevel は画面にも保存にもさわらない純粋な関数（テストしやすいように）。
   ※ いまは記録するだけで、ゲームの難しさはまだ変えていない（suggestLevel はまだ使っていない） */
import { Store } from "./storage.js";

export const RECENT = 20;     // スキルごとに覚えておく、最近の答えの数
export const MIN_TRIES = 8;   // 難しさを変えるのに必要な答えの数（少ないうちは決めつけない）

// 1問ぶんの結果を足した、新しい記録を返す（もとの記録は変えない）
// stats: { [スキル]: { n: 答えた数, ok: 正解の数, last: [1,0,1,…]（新しい順・最大 RECENT 個） } }
export function addResult(stats, skill, ok) {
  const s = stats[skill] || { n: 0, ok: 0, last: [] };
  return { ...stats, [skill]: { n: s.n + 1, ok: s.ok + (ok ? 1 : 0), last: [ok ? 1 : 0, ...s.last].slice(0, RECENT) } };
}

// 最近の正答率（0〜1）。まだ答えていなければ null
export function accuracy(stats, skill) {
  const l = stats[skill]?.last;
  return l && l.length ? l.reduce((t, v) => t + v, 0) / l.length : null;
}

// 難しさ（レベル 0〜2）の提案。base はステージの進み具合で決まるいつものレベル。
// 最近の正答率が 9割以上なら 1つ上げ、6割未満なら 1つ下げる。答えが少ないうちは base のまま
export function suggestLevel(stats, skill, base) {
  const l = stats[skill]?.last || [], a = accuracy(stats, skill);
  if (l.length < MIN_TRIES) return base;
  const v = a >= 0.9 ? base + 1 : a < 0.6 ? base - 1 : base;
  return Math.max(0, Math.min(2, v));
}

// この端末に保存・読み込み（人ごとに key を変える）
export function loadStats(key) { try { return JSON.parse(Store.get(key)) || {}; } catch (e) { return {}; } }
export function saveStats(key, stats) { Store.set(key, JSON.stringify(stats)); }

/* Dopa-Math スキルごとの正答率と、難しさの決め方。
   スキル = 問題の型（src/problems.js の T のキー。例：a1_negans「答えがマイナスになる引き算」）。
   記録は「最近の答え」を新しい順に RECENT 個まで持つ（昔の苦手をいつまでも引きずらないように）。
   addResult・accuracy・suggestLevel は画面にも保存にもさわらない純粋な関数（テストしやすいように）。
   ※ いまは記録するだけで、ゲームの難しさはまだ変えていない（suggestLevel はまだ使っていない）
   日別の学習記録（addDay・report）も、ここで作る。今日の学習レポート（結果画面）に使う */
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

/* ---------- 日別の学習記録 ----------
   1日・1コースごとに1つ：{ date: "2026-12-03", course: "中級", n: 解いた問題数, ok: 正解数, sk: { [スキル]: { n: 出題数, ok: 正答数 } } }
   名前などの、人がわかる情報は入れない。古いものは DAYS_KEEP 日分だけ残す */
export const DAYS_KEEP = 180;
const pad = n => String(n).padStart(2, "0");
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;  // その端末の日付
// 1問ぶんを足した、新しい記録を返す（もとの記録は変えない）
export function addDay(days, date, course, skill, ok) {
  const i = days.findIndex(d => d.date === date && d.course === course);
  const d = i < 0 ? { date, course, n: 0, ok: 0, sk: {} } : days[i], s = d.sk[skill] || { n: 0, ok: 0 };
  const nd = { ...d, n: d.n + 1, ok: d.ok + (ok ? 1 : 0), sk: { ...d.sk, [skill]: { n: s.n + 1, ok: s.ok + (ok ? 1 : 0) } } };
  const keep = dayOf(new Date(new Date(date + "T00:00").getTime() - DAYS_KEEP * 864e5));
  return [...days.slice(0, i < 0 ? days.length : i), nd, ...(i < 0 ? [] : days.slice(i + 1))].filter(x => x.date > keep);
}
// スキルごとに合計する（コースはまとめる）
const sum = list => { const o = {}; for (const d of list) for (const [k, v] of Object.entries(d.sk)) { const t = o[k] || (o[k] = { n: 0, ok: 0 }); t.n += v.n; t.ok += v.ok; } return o; };
/* 今日の学習レポート。
   up（伸びたスキル）：今日2問以上やって、前の日までより正解率が上がったもの（前の記録がなければ、今日8割以上）。上がった順に2つまで
   low（もう少しのスキル）：今日2問以上やって、正解率が8割に届かないもの。低い順に2つまで（up に入ったものは除く） */
export const UP_MIN = 2, GOOD = 0.8;
export function report(days, date) {
  const today = days.filter(d => d.date === date), n = today.reduce((t, d) => t + d.n, 0), ok = today.reduce((t, d) => t + d.ok, 0);
  const now = sum(today), before = sum(days.filter(d => d.date < date));
  const rows = Object.entries(now).filter(([, v]) => v.n >= UP_MIN).map(([skill, v]) => {
    const b = before[skill], acc = v.ok / v.n, pre = b && b.n >= UP_MIN ? b.ok / b.n : null;
    return { skill, n: v.n, ok: v.ok, acc, pre, gain: pre == null ? (acc >= GOOD ? acc - GOOD + 0.01 : -1) : acc - pre };
  });
  const up = rows.filter(r => r.gain > 0).sort((a, b) => b.gain - a.gain || b.n - a.n).slice(0, 2);
  const low = rows.filter(r => r.acc < GOOD && !up.includes(r)).sort((a, b) => a.acc - b.acc || b.n - a.n).slice(0, 2);
  return { n, ok, acc: n ? ok / n : null, up, low };
}

// この端末に保存・読み込み（人ごとに key を変える）
export function loadStats(key) { try { return JSON.parse(Store.get(key)) || {}; } catch (e) { return {}; } }
export function saveStats(key, stats) { Store.set(key, JSON.stringify(stats)); }
export function loadDays(key) { try { const d = JSON.parse(Store.get(key)); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
export function saveDays(key, days) { Store.set(key, JSON.stringify(days)); }

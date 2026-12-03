// テスト用の小さな式の計算機（problems.test.js と steps.test.js で使う）
/* ---------- problems.js とは別に作った、小さな式の計算機 ----------
   使えるもの：整数・分数の数（3/4）・＋ − × ÷・かっこ・2乗（^2）。eval は使わない。
   分数は約分した {n, d} で正確に計算する。割り算のたびに「割り切れたか」「0で割っていないか」を記録する */
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const R = (n, d = 1) => { if (d === 0) throw new Error("分母が0"); if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return { n: n / g, d: d / g }; };
export function evaluate(s) {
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

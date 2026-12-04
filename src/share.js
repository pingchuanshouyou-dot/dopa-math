/* Dopa-Math 今日の学習レポートを保護者に送る。
   トップ（オープニング）と結果画面の「📝 今日の学習レポート」から、下からのシートを開いて送る。
   ・文面は「今日はドパマスで○問、正解率○％。最大○コンボ！」とアプリのページのリンクだけ。
     名前（ニックネーム）や端末を見分ける番号などは入れない（reportText は数だけを受け取る）
   ・送り方：端末の共有機能（Web Share API。iPhone アプリの中は iOS の共有シート）→ 使えなければ LINE で送るページ。
     コピーのボタンもある */
import { $, APP } from "./app.js";
import { canShare, copyText, shareOut } from "./device.js";

// アプリの公開ページ（リンクのプレビューは index.html の OGP）。ビルドのときに vite.config.mjs の SITE が入る
export const SITE=typeof __SITE__!=="undefined"?__SITE__:"";
// ドパマス＋は plus/ のページ
export const pageUrl=()=>SITE&&SITE+(APP.key==="dopamathplus"?"plus/":"");

/* ---------- 文面（DOM にさわらない。tests/share.test.js で確かめる） ---------- */
// 今日の記録（records の中で今日のもの）から、問題数・正解率・最大コンボだけを数える
export function todayReport(recs){
  const n=recs.reduce((t,r)=>t+(r.n||0),0),ok=recs.reduce((t,r)=>t+(r.ok||0),0),ms=recs.reduce((t,r)=>t+(r.miss??(r.n||0)-(r.ok||0)),0);
  return {n,acc:ok+ms?Math.round(ok/(ok+ms)*100):0,combo:recs.reduce((m,r)=>Math.max(m,r.combo||0),0)};
}
const int=v=>Math.max(0,Math.round(Number(v)||0));
// app: アプリの名前（ドパマス・ドパマス＋）。数以外は受け取らないので、名前などは入りようがない
export function reportText(app,{n,acc,combo}){
  return `今日は${app}で${int(n)}問、正解率${Math.min(100,int(acc))}％。最大${int(combo)}コンボ！`;
}

/* ---------- シート ---------- */
let getRecs=()=>[],back=null;
const msg=t=>{$("#shrMsg").textContent=t};
function sheet(){
  let s=$("#shr");if(s)return s;
  s=document.createElement("div");s.id="shr";s.className="sheet shr";s.hidden=true;
  s.innerHTML=`<div class="in" role="dialog" aria-modal="true" aria-labelledby="shrH" aria-describedby="shrSub">
    <h2 id="shrH">📝 今日の学習レポート</h2>
    <p id="shrSub">おうちの人に見せよう。名前は入らないよ</p>
    <p class="shrt" id="shrT"></p>
    <button class="cta" id="shrGo" type="button"></button>
    <button class="cta ghost" id="shrCp" type="button">📋 コピー</button>
    <p class="shrmsg" id="shrMsg" role="status"></p>
    <button class="cta alt" id="shrX" type="button">とじる</button></div>`;
  document.body.appendChild(s);
  s.onclick=e=>{if(e.target===s)closeShare()};
  $("#shrX").onclick=closeShare;
  $("#shrGo").onclick=async()=>{const p=payload();if(!p)return;const how=await shareOut(p);msg(how==="line"?"LINE を開いたよ":how==="shared"?"送ったよ！":"")};
  $("#shrCp").onclick=async()=>{const p=payload();if(!p)return;msg(await copyText(p.text+"\n"+p.url)?"コピーしたよ！ メッセージにはりつけてね":"コピーできなかったよ。上の文を長押ししてコピーしてね")};
  addEventListener("keydown",e=>{if(e.key==="Escape"&&!s.hidden){e.preventDefault();closeShare()}});
  return s;
}
// 送る中身。今日まだ解いていないときは null
export function payload(){
  const r=todayReport(getRecs());if(!r.n)return null;
  return {title:`${APP.title}の学習レポート`,text:reportText(APP.title,r),url:pageUrl()};
}
export function openShare(){
  const s=sheet(),p=payload();
  $("#shrT").textContent=p?p.text:"今日はまだ問題を解いていないよ。1ステージ遊んだら、ここから送れるよ。";
  $("#shrGo").textContent=canShare()?"📤 送る":"LINE で送る";
  $("#shrGo").classList.toggle("line",!canShare());
  $("#shrGo").disabled=$("#shrCp").disabled=!p;msg("");
  back=document.activeElement;
  document.querySelectorAll(".ov:not([hidden])").forEach(o=>o.inert=true);
  s.hidden=false;(p?$("#shrGo"):$("#shrX")).focus();
}
export function closeShare(){
  const s=$("#shr");if(!s||s.hidden)return;
  s.hidden=true;document.querySelectorAll(".ov").forEach(o=>o.inert=false);back?.focus?.();
}
// 起動のとき（src/main.js）に1回。recs: 今日の記録を返す関数
export function initShare(recs){getRecs=recs}

/* Dopa-Math 保護者メニュー：保護者ゲートと、遊びすぎ対策（1日の目安時間・ひと休みの画面・演出をおさえる） */
import { $, APP } from "./app.js";
import { running, todays } from "./main.js";
import { dayOf } from "./learner.js";
import { goMap, screen } from "./screens.js";
import { Store } from "./storage.js";

/* ---------- 設定（この端末に1つ。だれが遊んでも同じ） ---------- */
export const PARENT_KEY=()=>APP.key+"-parent";
// 目安30分（こえても遊べる）・続けて10分遊んだら「ひと休みしよう」の画面。
// calm（演出をおさえる）は、まだ選んでいなければ null で、端末の「視差効果を減らす」に合わせる
export const PARENT_DEF={daily:30,hard:false,brk:10,calm:null};
export function parentSet(){try{return {...PARENT_DEF,...JSON.parse(Store.get(PARENT_KEY()))}}catch(e){return {...PARENT_DEF}}}
export function saveParent(v){Store.set(PARENT_KEY(),JSON.stringify({...parentSet(),...v}));applyCalm()}

/* ---------- 保護者ゲート ----------
   生まれた年（西暦）を入れてもらい、20歳以上なら通す。1回通ったら5分間は聞かない。
   保護者向けの操作だとわかるようにするためのもので、子どもが本気で通ろうとすれば通れる */
export let gatePass=0,gateNext=null;
export function needParent(next){
  if(Date.now()-gatePass<5*60e3){next();return}
  gateNext=next;$("#gateA").value="";$("#gateErr").textContent="";$("#gate").hidden=false;$("#gateA").focus();
}
$("#gateF").onsubmit=e=>{
  e.preventDefault();
  const y=+$("#gateA").value,age=new Date().getFullYear()-y;
  if(!/^\d{4}$/.test($("#gateA").value)||age<20||age>100){$("#gateErr").textContent="この操作は、保護者の方だけができます";return}
  gatePass=Date.now();$("#gate").hidden=true;const n=gateNext;gateNext=null;n&&n();
};
$("#gateX").onclick=()=>{$("#gate").hidden=true;gateNext=null};

/* ---------- 遊んだ時間 ----------
   1ステージごとに、始めてから終わるまでの時間（秒）を記録の play に入れる。
   ひと休みの画面は、続けて遊んだ時間で数える（5分以上あいたら休憩したとみなす）。
   続けて遊んだ時間は、その日のうちは読み込み直しても続きから数える */
export let stageT0=0,sinceBreak=0,lastEnd=0,brkAt=0,loaded=false;
const BRK_KEY=()=>APP.key+"-break";
const keepBrk=()=>Store.set(BRK_KEY(),JSON.stringify({d:dayOf(),s:sinceBreak,at:lastEnd}));
function loadBrk(){
  if(loaded)return;loaded=true;
  try{const b=JSON.parse(Store.get(BRK_KEY()));if(b&&b.d===dayOf()){sinceBreak=b.s||0;lastEnd=b.at||0}}catch(e){}
}
export function playStart(){loadBrk();stageT0=Date.now();if(Date.now()-lastEnd>5*60e3)sinceBreak=0}
const fromT=()=>Math.max(stageT0,brkAt);  // ひと休みのあとは、そこから数える
export function playEnd(){const s=Math.round((Date.now()-stageT0)/1000);sinceBreak+=(Date.now()-fromT())/1000;lastEnd=Date.now();keepBrk();return s}
// 続けて遊んでいる時間（秒）
export const playing=()=>sinceBreak+(running?(Date.now()-fromT())/1000:0);

/* ---------- ひと休み ----------
   続けて遊んだ時間が brk 分（はじめは10分）になったら、ステージの途中でも「ひと休みしよう」の画面を出す。
   ボタンを押すまで閉じない（画面の外を押しても、Esc でも閉じない）。「続ける」で続けられ、その日はまた brk 分ごとに出る */
export const breakDue=()=>{const b=parentSet().brk;return b>0&&playing()>=b*60};
let brkGo=null,brkT=0;
// go(続けるか)：ボタンを押したときに呼ぶ。そのとき、続けて遊んだ時間を0から数え直す
export function showBreak(go){
  brkGo=go;brkT=Date.now();
  $("#brkMsg").textContent=`${parentSet().brk}分つづけて遊んだよ。目を休めて、遠くを見たり、のびをしたりしよう`;
  screen("brk");$("#brkGo").focus({preventScroll:true});
}
function endBreak(cont){
  const go=brkGo;brkGo=null;
  stageT0+=Date.now()-brkT;  // 休んでいた時間は、遊んだ時間に入れない
  sinceBreak=0;brkAt=Date.now();lastEnd=Date.now();keepBrk();
  screen("");go&&go(cont);
}
$("#brkGo").onclick=()=>endBreak(true);
$("#brkEnd").onclick=()=>endBreak(false);

// 今日遊んだ時間（秒）。記録より前のもの（play がない）は、計算時間で代わりに数える
export const todayPlay=()=>todays().reduce((t,r)=>t+(r.play??r.sec??0),0)+(running?Math.round((Date.now()-stageT0)/1000):0);
export const overDaily=()=>{const d=parentSet().daily;return d>0&&todayPlay()>=d*60};

// ステージを始める前：目安時間をこえていて「遊べないようにする」設定なら、休みの画面を出す
export function mayStart(){
  if(!(overDaily()&&parentSet().hard))return true;
  $("#restMsg").textContent=`今日の目安時間（${parentSet().daily}分）になりました。また明日あそぼう！`;
  screen("rest");return false;
}
// 結果画面のひとこと：目安時間をこえた（ひと休みは、続けて遊んだ時間で画面を出す。showBreak）
export function careNote(){
  const p=parentSet();
  if(overDaily())return {t:`🌙 今日の目安時間（${p.daily}分）になったよ。今日はここまでにしよう`,stop:p.hard};
  return null;
}

/* ---------- 演出をおさえる ----------
   オンのとき、背景の動き（フィーバーの背景・流れる数字）・画面のゆれ・粒子（紙吹雪・キーの💗）を止める。
   まだ選んでいなければ、端末の「視差効果を減らす」に合わせる（オンなら最初からオン）。
   名前メニュー（だれでも）と保護者メニューの両方から切りかえられる */
const RM=typeof matchMedia==="function"?matchMedia("(prefers-reduced-motion: reduce)"):null;
export const calm=()=>parentSet().calm??!!RM?.matches;
export function applyCalm(){
  document.body.classList.toggle("calm",calm());
  const b=$("#mCalm");if(b){b.setAttribute("aria-checked",String(calm()));$("#mCalmV").textContent=calm()?"オン":"オフ"}
}
RM?.addEventListener?.("change",applyCalm);
$("#mCalm").onclick=()=>saveParent({calm:!calm()});

/* ---------- 保護者メニュー ---------- */
export function drawParent(){
  const p=parentSet(),m=Math.floor(todayPlay()/60);
  $("#pToday").textContent=`今日の学習時間：${m}分`;
  $("#pDaily").value=p.daily;$("#pHard").checked=p.hard;$("#pBreak").value=p.brk;$("#pCalm").checked=calm();
}
$("#mParent").onclick=()=>{$("#umenu").hidden=true;needParent(()=>{drawParent();screen("parent")})};
$("#pDaily").onchange=e=>saveParent({daily:+e.target.value});
$("#pHard").onchange=e=>saveParent({hard:e.target.checked});
$("#pBreak").onchange=e=>saveParent({brk:+e.target.value});
$("#pCalm").onchange=e=>saveParent({calm:e.target.checked});
$("#parentBack").onclick=()=>goMap();
$("#restBack").onclick=()=>goMap();

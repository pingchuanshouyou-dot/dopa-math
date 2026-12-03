/* Dopa-Math 画面の制御と入力：プレイ画面（出題・制限時間・ヒント・弱体化・演出・回答の判定・テンキー・ステージの開始と結果）、
   遊ぶ人（ニックネーム）と記録の読み込み、起動（boot） */
import { $, APP, BASE_DMG, css, BOSS_HP, DAILY, LIMIT, MISS2, MISS3, NORMAL_N, QUICK, T, TIERS, WEAK, WORLDS, chunk, clashes, courseOf, hintFor, html, makeQ, pointFor, rnd, setApp, stageName, stageTopic, weaken } from "./app.js";
import { SKINS, applySkin, drawFloats, dur, goMap, opening, rankOf, screen, setMapW, skinsOpen, streak, unlocked, when, xpOf } from "./screens.js";
import { applyCalm, breakDue, calm, careNote, mayStart, playEnd, playStart, showBreak } from "./parent.js";
import { audio, bgmStart, bgmStop, setMuted, sfxCrit, sfxHint, sfxNg, sfxOk, sfxWin, tone } from "./audio.js";
import { haptic, shareOut } from "./device.js";
import { initPwa } from "./pwa.js";
import { Store, cloud, startStorage } from "./storage.js";
import { addDay, addResult, dayOf, loadDays, loadStats, report, saveDays, saveStats } from "./learner.js";
export let runId=0,sw=0,ss=0,kind,stg,qn,pts,seen,q,typed="",t0=0,tSum=0,score,combo,maxCombo,done,okN,misses,fever,busy,running=false,
    weakLeft,hlOn,tRaf,tplMiss,hp,hpMax;

/* ---------- 出題 ---------- */
export const sid=(w,s)=>`${w+1}-${s+1}`;
export function level(){
  const base=kind==="normal"?(done<4?0:done<8?1:2):Math.floor((1-hp/hpMax)*3)+(kind==="big"?1:0);
  return Math.min(2,base+(stg.L||0));
}
export function nextQ(){
  // alt のステージは型を順番に交互で出す（例：マイナスを引く計算 → 掛け算 → …）
  q=makeQ(stg.alt?[stg.t[qn%stg.t.length]]:stg.t,level(),seen);seen.add(q.text);qn++;
  showQ();enter();
}
/* 長い式は、はみ出さない大きさまで文字を小さくする。
   ドパマスは1行（横にはみ出さない）、ドパマス＋は2行まで折り返してよい（答えの行がヒントの文字にかぶらない）。
   いつもの大きさ（CSS）から 1px ずつ下げ、14px より小さくはしない */
export function fitEq(){
  const e=$("#eqQ"),r=$("#eqR"),h=$("#hint");
  e.style.fontSize="";
  let px=parseFloat(getComputedStyle(e).fontSize);
  const over=()=>e.scrollWidth>e.clientWidth+1||r.getBoundingClientRect().bottom>h.getBoundingClientRect().top+2;
  while(px>14&&over()){px-=1;e.style.fontSize=px+"px"}
}
// 画面の向きやアドレスバーの出入りで幅・高さが変わったら合わせ直す
const refit=()=>{if(running&&q)fitEq()};
addEventListener("resize",refit);window.visualViewport?.addEventListener("resize",refit);
export function showQ(){
  typed="";hlOn=false;
  const el=$("#eqQ");el.className="";
  el.innerHTML=html(q.ast);
  $("#eqR").className="";draw();fitEq();
  $("#eq").setAttribute("aria-label",spoken(q.text)+(q.lead?"":" イコール？"));
  sr("問題。"+$("#eq").getAttribute("aria-label")+(q.lead?" しかくに入る数は？":""));
  $("#weak").disabled=weakLeft<=0||q.weak;$("#weakN").textContent=weakLeft;
  $("#hint").textContent=q.weak?"🧪 弱体化中！ルールは同じ、数字だけ小さくしたよ":"答えを打つだけ。エンター不要！";
  t0=performance.now();
}
export const show=t=>t.replace("-","−");
/* ---------- 読み上げ（VoiceOver）----------
   式は記号の組み合わせなので、そのままだと読み上げがわかりにくい。日本語の読み方にして、
   画面には出さない読み上げ用の場所（#sr）に入れる */
export const SAY_SUP={"⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9","ˣ":"x","⁻":"マイナス","⁺":"プラス","⁽":"","⁾":""};
export function spoken(t){
  return t
    .replace(/∫\((.+?)→(.+?)\)/g,"$1から$2までの積分 ").replace(/∫/g,"積分 ")
    .replace(/\^\((.+?)\)/g,(m,a)=>"の"+[...a].map(c=>SAY_SUP[c]??c).join("")+"乗").replace(/\^(\w+)/g,"の$1乗")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ˣ⁺⁻⁽⁾]+/g,m=>"の"+[...m].map(c=>SAY_SUP[c]).join("")+"乗")
    .replace(/([\dπ]+)\/(\d+)/g,"$2ぶんの$1")
    .replace(/ − /g," ひく ").replace(/ \+ /g," たす ").replace(/ × /g," かける ").replace(/ ÷ /g," わる ").replace(/ = /g," イコール ")
    .replace(/−/g,"マイナス").replace(/\+/g,"プラス").replace(/\//g," わる ")
    .replace(/\(/g," かっこ ").replace(/\)/g," かっことじ ")
    .replace(/√/g,"ルート").replace(/π/g,"パイ").replace(/□/g," しかく ").replace(/\bdx\b/g,"ディーエックス")
    .replace(/log/g," ログ ").replace(/sin/g," サイン ").replace(/cos/g," コサイン ").replace(/\|/g," ")
    .replace(/\s+/g," ").trim();
}
export const sr=t=>{$("#sr").textContent=t};
// 答えの行の頭。ふつうは「= 」。穴うめの問題では問題の側で q.lead を決める
export function draw(){$("#eqR").innerHTML=(q.lead??"= ")+(typed?show(typed):`<span class="ph">?</span>`)}

/* ---------- 制限時間：3秒でヒント、時間切れで解説を出す（解説を出している間は時間が止まる） ---------- */
export function tick(){
  if(!running)return;
  tRaf=requestAnimationFrame(tick);
  if(busy)return;
  if(breakDue()){takeBreak();return}
  const lim=LIMIT[sw],dt=(performance.now()-t0)/1000,left=Math.max(0,1-dt/lim),bar=$("#tBar");
  bar.style.transform=`scaleX(${left})`;
  bar.className=dt<QUICK?"":left>.25?"mid":"low";
  if(dt>=QUICK&&!typed)showHint();
  if(dt>=lim)timeUp();
}

// ひと休みの画面（src/parent.js）。出している間は時間を止め、「続ける」で同じ問題の続きから。「ここでおわる」ならステージを終える
export function takeBreak(){
  busy=true;const used=performance.now()-t0,id=runId;
  showBreak(cont=>{if(!running||id!==runId)return;if(!cont){finish("quit");return}t0=performance.now()-used;busy=false});
}

/* ---------- 救済①：3秒入力がなければ、最初に計算する塊とぶつかる符号を光らせる ---------- */
// 光らせた場所に合わせて、何から計算すればいいかを一言で
export function hintText(c,cl){
  if(!c)return "水色の符号に注目！ ＋と−がぶつかってるよ";
  if(c.t==="p")return "💡 光っているカッコの中から計算してみて！";
  if(c.t==="w")return "💡 光っている2乗から計算してみて！";
  if(c.op==="×"||c.op==="÷")return "💡 光っている掛け算・割り算から先に計算してみて！";
  return "💡 光っている左の2つから計算してみて！";
}
export function showHint(){
  if(!running||busy||hlOn)return;
  hlOn=true;
  if(kind!=="normal")say(SAY.idle);
  const c=chunk(q.ast),cl=clashes(q.ast),el=$("#eqQ");
  if(!c&&!cl.length)return;
  el.classList.add("dim");
  if(c)el.querySelector(`[data-i="${c.id}"]`).classList.add("hl");
  // 問題の側に一言ガイド（hintFor）があればそれを使う
  $("#hint").textContent=typeof hintFor==="function"?hintFor(q):hintText(c,cl);
  // 塊（ピンク）があるときは、その中でぶつかる符号だけ水色にして、目線がばらけないようにする
  const box=c&&el.querySelector(`[data-i="${c.id}"]`);
  cl.forEach(([o,l])=>{const op=el.querySelector(`[data-o="${o}"]`);if(box&&!box.contains(op))return;
    op.classList.add("hs");el.querySelector(`[data-i="${l}"] .sg`).classList.add("hs")});
  sfxHint();
}

/* ---------- 救済②：弱体化。式の形はそのまま、数字だけ小さく ---------- */
$("#weak").onclick=()=>{
  if(!running||busy||weakLeft<=0||q.weak)return;
  audio();
  const w=weaken(q);
  if(!w){pop("もう最弱だよ🧪");return}  // もとから一番小さい数のときは回数を使わない
  weakLeft--;q=w;
  card.classList.remove("weakfx");void card.offsetWidth;card.classList.add("weakfx");
  tone(500,.15,"sine",.12);tone(300,.25,"sine",.1,.1);
  pop("🧪 弱体化！");showQ();
};

/* ---------- 演出 ---------- */
export const card=$("#card");
export function enter(){
  card.style.transition="none";
  card.style.transform="translateY(40px) scale(.94)";card.style.opacity="0";
  void card.offsetWidth;
  card.style.transition="transform .12s ease-out,opacity .12s";
  card.style.transform="";card.style.opacity="1";
  card.classList.remove("hit","miss","okb");
}
export function burst(){
  if(calm())return;  // 演出をおさえる設定（src/parent.js）
  const r=card.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const em=fever>0?["🔥","⭐","✨"]:["✨","⭐","💥"];
  for(let i=0;i<14;i++){
    const e=document.createElement("span");e.className="p";
    e.textContent=em[i%em.length];e.style.left=cx+"px";e.style.top=cy+"px";
    const a=Math.random()*6.28,d=80+Math.random()*120;
    e.style.setProperty("--dx",Math.cos(a)*d+"px");e.style.setProperty("--dy",Math.sin(a)*d+"px");
    document.body.appendChild(e);setTimeout(()=>e.remove(),750);
  }
}
export const WORDS=["天才すぎ✨","神！！","えぐい🔥","優勝🏆","それな💯","しか勝たん💕","沼る〜🫠","ガチ盛れ📸","最強かよ👑"];
export function pop(t,id){const p=$(id||"#pop");p.textContent=t;p.classList.remove("go");void p.offsetWidth;p.classList.add("go")}
// ステージ中の「◯秒後に次へ」用。やめた後や別のステージを始めた後には動かない
export function later(f,ms){const id=runId;setTimeout(()=>{if(running&&id===runId)f()},ms)}
/* ---------- ボスのセリフ（吹き出し） ---------- */
export let foe=null,sayT;
export const SAY={
  hurt:["ぴえん🥺","計算はやすぎ…！","ちょ、待って😵","いたっ💦","それ反則でしょ…"],
  crit:["クリティカルはずるい😭","FEVERやめて〜🔥","まぶしっ…！✨"],
  oops:["おしい〜！","ドンマイ、次いこ！","途中式を見たら、次は負けないかも…😳"],
  idle:"あれ〜？手が止まってるよ？😏",lose:"覚えてなさいよ〜😭"
};
export const pick1=a=>a[rnd(0,a.length-1)];
export function say(t,ms=1700){const e=$("#say");e.textContent=t;fx(e,"on");clearTimeout(sayT);sayT=setTimeout(()=>e.classList.remove("on"),ms)}
export function fx(el,c){el.classList.remove(c);void el.offsetWidth;el.classList.add(c)}
// ダメージや攻撃の動きが終わったら、いつものふわふわに戻す
$("#bEmo").addEventListener("animationend",e=>{if(e.animationName!=="bob")e.target.classList.remove("hit","atk")});
export function hud(){
  $("#sc").textContent=score;
  $("#cb").textContent=combo>1?combo+" COMBO":"";
  document.body.classList.toggle("fever",fever>0);
  $("#fev").hidden=!(fever>0);
  if(kind==="normal"){$("#pBar").style.width=done/NORMAL_N*100+"%";$("#pTxt").textContent=`${done} / ${NORMAL_N}`}
  else $("#bHp").style.width=Math.max(0,hp/hpMax*100)+"%";
  drawOya("P");
}

/* ---------- ごほうびゲージ：今日の正解数 ---------- */
export const today=()=>new Date().toDateString();
export const todays=()=>myRecs.filter(r=>new Date(r.at).toDateString()===today());
// 残り問題数は見せずにパーセントだけ。FEVER中の正解は2ポイントでゲージがぐんぐん伸びる
export function oyaPct(){const t=todays().reduce((t,r)=>t+(r.pts??r.ok),0)+(running?pts:0);return Math.min(100,Math.floor(t/DAILY*100))}
export function drawOya(k){
  const p=oyaPct();
  $("#oyaBar"+k).style.width=p+"%";$("#oya"+k).setAttribute("aria-valuenow",p);
  $("#oyaTxt"+k).textContent=p>=100?"達成🎉":p+"%";
  $("#oya"+k).classList.toggle("full",p>=100);
}

/* ---------- 回答（テンキー・エンター不要の即判定） ---------- */
export function press(k){
  if(busy||!running)return;
  audio();
  if(k==="C"){typed="";draw();return}
  if(k==="-"){if(typed)return;typed="-"}else typed+=k;
  const want=String(q.ans);
  if(!want.startsWith(typed)){miss();return}  // 1文字でもズレたら即ミス
  tone(900,.04,"sine",.07);
  if(typed===want)correct();else draw();
}
export function correct(){
  busy=true;draw();card.classList.add("hit");fx(card,"okb");sr("正解！");
  const dt=(performance.now()-t0)/1000,quick=dt<=QUICK,sp=quick?1.5:1;
  okN++;done++;learn(true);pts+=fever>0?2:1;combo++;maxCombo=Math.max(maxCombo,combo);tSum+=dt;
  // FEVER中に正解した分がクリティカル（2倍）
  const crit=fever>0;
  score+=Math.round((crit?20:10)*sp);
  if(quick)pop(`⚡ ${dt.toFixed(1)}秒！ ×1.5`,"#spd");
  if(kind!=="normal"){
    const dmg=Math.round(BASE_DMG*(1+.1*(combo-1))*(crit?2:1)*sp);
    hp-=dmg;fx($("#bEmo"),"hit");
    const d=$("#dmg");d.textContent=(crit?"CRITICAL!! ":"")+"−"+dmg;d.classList.toggle("crit",crit);fx(d,"go");
    if(crit){fx($("#app"),"bigshake");sfxCrit();haptic("crit")}
    if(hp>0)say(crit?pick1(SAY.crit):pick1([foe.ow,...SAY.hurt]));
  }
  if(combo%5===0){fever=5;pop("FEVER!!")}else{if(fever>0)fever--;if(!crit||kind==="normal")pop(WORDS[rnd(0,WORDS.length-1)])}
  if(kind!=="normal"&&hp<=0){hud();sfxOk(combo);burst();$("#bEmo").classList.add("dead");pop("撃破！！");say(SAY.lose,1200);later(()=>finish("clear"),900);return}
  sfxOk(combo);burst();
  haptic("ok");
  hud();
  later(()=>{if(kind==="normal"&&done>=NORMAL_N){finish("clear");return}nextQ();busy=false},100);
}
/* ---------- まちがえたとき・時間切れ ----------
   責めない。ハートは減らさない（終わるのはコンボと FEVER だけ）。
   下からせり上がるシートに、正解の式と途中式を出す。自動では閉じず、「次へ」で次の問題へ進む（その間、時間は止まる） */
export function oops(){
  misses++;learn(false);tplMiss[q.tpl]=(tplMiss[q.tpl]||0)+1;
  combo=0;fever=0;sfxNg();
  card.classList.remove("hit");card.classList.add("miss");
  fx($("#stage"),"shake");haptic("ng");
  if(kind!=="normal"){fx($("#bEmo"),"atk");say(pick1(SAY.oops))}
  hud();
}
export function miss(){busy=true;oops();explain("miss")}
export function timeUp(){busy=true;oops();explain("time")}
const ROUND="①②③④⑤⑥⑦⑧⑨⑩";
export function explain(why){
  const x=$("#xp"),ans=show(String(q.ans));
  $("#xpH").textContent=why==="time"?"じっくり考えたね！":"おしい！";
  $("#xpSub").textContent=why==="time"?"答えと途中式を、いっしょに見てみよう":"あと少し！ 途中式をいっしょに見てみよう";
  // 正解の式。穴うめ（ドパマス＋）は、式の下に「□ = 答え」
  $("#xpQ").innerHTML=q.lead?`<div>${html(q.ast)}</div><div>${q.lead}<b class="xpa">${ans}</b></div>`:`${html(q.ast)}<span class="tk"> = </span><b class="xpa">${ans}</b>`;
  $("#xpSt").innerHTML=(q.steps||[]).map((s,i)=>`<li><span class="xpn" aria-hidden="true">${ROUND[i]||i+1}</span><span class="xpe">${s.h}</span></li>`).join("");
  $("#xpPt").textContent=pointFor(q)||"";
  x.hidden=false;x.scrollTop=0;
  sr(`${$("#xpH").textContent} 正解は ${spoken(q.text)}${q.lead?"、しかくに入る数は ":" イコール "}${spoken(ans)}。`+(q.steps||[]).map((s,i)=>`${i+1}。${spoken(s.t)}`).join("。")+`。ここがポイント。${pointFor(q)||""}`);
  $("#xpNext").focus({preventScroll:true});
}
export function closeXp(){$("#xp").hidden=true}
// 「次へ」：解説を閉じて次の問題へ（12問終わったらクリア）
export function xpNext(){
  if($("#xp").hidden||!running)return;
  closeXp();done++;card.classList.remove("miss");
  if(kind==="normal"&&done>=NORMAL_N){finish("clear");return}
  nextQ();busy=false;
}
$("#xpNext").onclick=()=>{audio();xpNext()};

/* ---------- テンキー ---------- */
export const KP=["💗","✨","⭐","🩷","💫"];
export function kiss(x,y){
  if(calm())return;  // 演出をおさえる設定（端末の「視差効果を減らす」も）のときは粒子を出さない
  const e=document.createElement("span");e.className="kp";e.textContent=KP[rnd(0,KP.length-1)];
  e.style.left=x+"px";e.style.top=y+"px";e.style.setProperty("--dx",rnd(-24,24)+"px");
  document.body.appendChild(e);setTimeout(()=>e.remove(),720);
}
export let padPtr=0;
$("#pad").addEventListener("pointerdown",e=>{
  const b=e.target.closest(".key");if(!b)return;
  e.preventDefault();padPtr=Date.now();
  fx(b,"on");kiss(e.clientX,e.clientY);haptic("tap");
  press(b.dataset.k);
});
// VoiceOver のダブルタップやキーボードの Enter は pointerdown が来ないことがあるので click でも受ける（二重にならないように）
$("#pad").addEventListener("click",e=>{
  const b=e.target.closest(".key");if(!b||Date.now()-padPtr<800)return;
  haptic("tap");press(b.dataset.k);
});
// ステージ中は、2本指の拡大（iPhone の gesturestart）でテンキーがずれないようにする。マップなどほかの画面では拡大できる
document.addEventListener("gesturestart",e=>{if(running)e.preventDefault()});
document.addEventListener("keydown",e=>{
  if(!running)return;
  if(!$("#xp").hidden){if(e.key==="Enter"||e.key===" "){e.preventDefault();xpNext()}return}  // 解説を出している間は「次へ」だけ
  if(/^[0-9]$/.test(e.key))press(e.key);
  else if(e.key==="-")press("-");
  else if(["Backspace","Delete","Escape","c","C"].includes(e.key))press("C");
});

/* ---------- ステージ開始と結果 ---------- */
export function startStage(w,s){
  if(!mayStart())return;  // 目安時間をこえて「遊べないようにする」設定のとき（js/parent.js）
  playStart();
  runId++;sw=w;ss=s;kind=s===3?"mid":s===6?"big":"normal";stg=WORLDS[w].st[s];qn=0;
  audio();
  seen=new Set();tplMiss={};
  score=0;pts=0;tSum=0;combo=0;maxCombo=0;done=0;okN=0;misses=0;fever=0;busy=false;running=true;weakLeft=WEAK;closeXp();
  $("#stg").textContent=sid(w,s);
  $("#prog").hidden=kind!=="normal";$("#boss").hidden=kind==="normal";
  if(kind!=="normal"){
    const b=WORLDS[w].boss[kind==="mid"?0:1];
    hpMax=hp=BOSS_HP[kind==="mid"?0:1];
    $("#bEmo").textContent=b.e;$("#bName").textContent=b.n;$("#bEmo").className="bemo";
    foe=b;$("#say").classList.remove("on");later(()=>say(b.hi,2400),500);
  }
  $("#tMark").style.left=QUICK/LIMIT[w]*100+"%";
  screen("");hud();nextQ();bgmStart();cancelAnimationFrame(tRaf);tick();soundTip();
  if(kind!=="normal")pop("BOSS BATTLE!");
}
/* 初めて遊ぶときに1回だけ「音が出ないときは」のお知らせを出す。
   iPhone では消音スイッチ（マナーモード）がオンだと、ほかのアプリの音楽を止めない設定（src/device.js）なので鳴らない */
export function soundTip(){
  const k=APP.key+"-soundtip";
  if(Store.get(k))return;
  Store.set(k,"1");
  const e=$("#sndTip");e.hidden=false;
  setTimeout(()=>{e.hidden=true},7000);
}
$("#sndTip").onclick=()=>{$("#sndTip").hidden=true};
export function starsOf(clear){return clear?misses<=MISS3?3:misses<=MISS2?2:1:0}
export const nextOf=(w,s)=>s<6?[w,s+1]:w<WORLDS.length-1?[w+1,0]:null;
export let last;
export function finish(how){
  running=false;busy=false;bgmStop();cancelAnimationFrame(tRaf);document.body.classList.remove("fever");closeXp();
  const play=playEnd();  // このステージで遊んだ時間（秒）
  if(how==="quit"&&done===0&&okN===0){goMap();return}
  const clear=how==="clear",stars=starsOf(clear),id=sid(sw,ss);
  if(clear)score+={normal:30,mid:60,big:100}[kind];
  const r={at:Date.now(),st:id,n:done,ok:okN,pts,miss:misses,sec:Math.round(tSum*10)/10,play,combo:maxCombo,score,clear,stars};
  saveRec(r);
  const had=skinsOpen();
  if(clear&&stars>(myProg[id]||0)){myProg[id]=stars;cloud.saveProg(id,stars).catch(e=>console.error(e))}
  const fresh=skinsOpen().filter(k=>!had.includes(k));
  last={clear,id,w:sw,s:ss};
  $("#rH").textContent=clear?(kind==="normal"?"STAGE CLEAR!":"BOSS撃破！"):"おつかれ！";
  $("#rH").className=clear?"win":"";
  const avg=okN?tSum/okN:0;
  $("#cStage").textContent=`STAGE ${id}　${stageName(sw,ss)}`;$("#cDate").textContent=when(Date.now()).split(" ")[0];
  $("#cName").textContent=me.name;
  $("#cTitle").textContent=TIERS[Math.floor((rankOf(myXp)-1)/10)];
  $("#cBadge").innerHTML=okN?`⚡ 反射神経ランク ${reflex(avg)}<small>正解までの平均 ${avg.toFixed(1)}秒</small>`:"⚡ 反射神経ランク ―<small>次は1問でも正解しよう！</small>";
  $("#cStreak").textContent=streak().days?`・🔥${streak().days}日連続`:"";
  $("#rS").innerHTML=clear?[1,2,3].map(i=>`<i class="${i>stars?"off":""}" data-css="animation-delay:${i*.15}s">★</i>`).join(""):"";css($("#rS"));
  $("#rN").textContent=done;
  $("#rA").textContent=(okN+misses?Math.round(okN/(okN+misses)*100):0)+"%";
  $("#rC").textContent=maxCombo;$("#rT").textContent=dur(tSum);
  const p=oyaPct();
  $("#rM").textContent=p>=100?"🎁 ごほうびゲージ 100%！今日の目標クリア🎉":`🎁 ごほうびゲージ ${p}%`;$("#rB").style.width=p+"%";
  const w=Object.keys(tplMiss).sort((a,b)=>tplMiss[b]-tplMiss[a])[0];
  const gate=clear&&kind==="normal"&&stars<2;
  $("#rW").textContent=gate?`★2（まちがい${MISS2}回まで）を取ると、次のステージが開くよ！ 途中式を思い出して、もう一回いってみよう`:w?`次に伸ばせるのは「${T[w].n}」（おしかったのは${tplMiss[w]}回）。手が止まると最初に計算する所が光るよ`:"全問正解！天才すぎ✨";
  const nx=nextOf(sw,ss);$("#nextSt").hidden=!(nx&&unlocked(...nx));
  // ★1のときは「リトライ」を大きく出す
  const retry=gate;
  $("#again").className=retry?"cta":"cta alt";$("#again").textContent=retry?"🔁 リトライ":"もう一回";
  // 遊びすぎ対策のひとこと（js/parent.js）。「遊べないようにする」設定なら、次のステージともう一回を出さない
  const care=careNote();$("#rCare").hidden=!care;$("#rCare").textContent=care?care.t:"";
  $("#again").hidden=!!care?.stop;if(care?.stop)$("#nextSt").hidden=true;
  if(fresh.length)$("#rR").textContent+=`　🎨 着せ替え「${SKINS[fresh[0]].n}」が解放されたよ！`;
  drawDay();
  if(clear)sfxWin();
  screen("res");
}
// 親に送って本当に通じる、まじめな学習報告の文面
// 反射神経ランク：正解までの平均時間が、そのワールドの制限時間の何割か
export function reflex(avg){
  const r=avg/LIMIT[sw];
  return r<=.15?"SSS（神✨）":r<=.25?"SS（えぐい🔥）":r<=.4?"S（優勝🏆）":r<=.6?"A（いい感じ💕）":"B（のびしろ🌱）";
}
export function shareText(){
  const l=todays(),n=l.reduce((t,r)=>t+r.n,0),ok=l.reduce((t,r)=>t+r.ok,0),ms=l.reduce((t,r)=>t+(r.miss??r.n-r.ok),0);
  const acc=ok+ms?Math.round(ok/(ok+ms)*100):0,{id,clear,w,s}=last;
  return `【${APP.name} 学習報告】\n本日のトレーニング（${n}問・正解率${acc}%）を完了しました💮\n学習内容：ステージ${id}「${stageTopic(w,s)}」${clear?"クリア":"に取り組みました"}`+(oyaPct()>=100?"\n本日の目標を達成しました✅":"");
}
$("#share").onclick=async()=>{
  const t=shareText();
  await shareOut(t,"学習レポートを送る");
};
$("#again").onclick=()=>startStage(last.w,last.s);
$("#nextSt").onclick=()=>{const nx=nextOf(last.w,last.s);if(nx){setMapW(nx[0]);startStage(nx[0],nx[1])}};
$("#toMap").onclick=()=>goMap();
$("#quit").onclick=()=>{if(!running)return;if(confirm("マップにもどる？（ここまでの記録は残るよ）"))finish("quit")};
$("#mute").onclick=()=>{const m=$("#mute").textContent==="🔊";setMuted(m);$("#mute").textContent=m?"🔇":"🔊"};


/* ---------- 遊ぶ人と記録 ----------
   アカウントは作らない。ニックネームだけを決めてもらい、記録といっしょにこの端末の中だけに保存する */
export let me=null,myRecs=[],myProg={},myXp=0,loadP=null,stats={};
// 新しい人に切り替わったら記録を読み込む。同じ人なら読み込み中の約束を返す
export function setUser(u){
  if(u&&me&&u.id===me.id){if(u.name)me.name=u.name;return loadP}
  me=u;myRecs=[];myXp=0;myProg={};stats={};days=[];
  loadP=u?Promise.all([cloud.listRecords(),cloud.getProfile()]).then(([l,p])=>{
    if(me!==u)return;
    myRecs=l;myProg=p.prog||{};stats=loadStats(statsKey());days=loadDays(daysKey());
    // XPを持っていない人は、今までの記録から計算して保存しておく
    let x=p.xp;if(x==null){x=l.reduce((t,r)=>t+xpOf(r),0);cloud.setXp(x).catch(e=>console.error(e))}
    myXp=x;
    // 遊べる中でいちばん先のワールドをマップに出す
    let w=0;while(w<WORLDS.length-1&&unlocked(w+1,0))w++;setMapW(w);
  }).catch(e=>console.error(e)):Promise.resolve();
  return loadP.then(()=>{applySkin();applyCalm();opening()});
}
// スキル（問題の型）ごとの正答率を記録する（src/learner.js）。今はまだ難しさは変えない
export const statsKey=()=>APP.key+"-learner:"+(me?me.id:"");
export function learn(ok){if(!me||!q)return;stats=addResult(stats,q.tpl,ok);saveStats(statsKey(),stats);
  days=addDay(days,dayOf(),courseOf(sw),q.tpl,ok);saveDays(daysKey(),days)}
/* 日別の学習記録（日付・コース・問題数・正解数・スキル別の出題数と正答数。src/learner.js）と、結果画面の「今日の学習レポート」 */
export let days=[];
export const daysKey=()=>APP.key+"-daily:"+(me?me.id:"");
const pc=v=>Math.round(v*100)+"%";
export function drawDay(){
  const r=report(days,dayOf()),line=(id,t)=>{$(id).textContent=t};
  line("#dayN",r.n?`今日は ${r.n}問 にチャレンジ。正解率 ${pc(r.acc)}`:"今日の記録はまだないよ");
  $("#dayUp").innerHTML="";$("#dayLow").innerHTML="";
  const li=(id,t)=>{const e=document.createElement("li");e.textContent=t;$(id).appendChild(e)};
  if(r.up.length)r.up.forEach(x=>li("#dayUp",`「${T[x.skill].n}」 ${x.pre==null?`今日 ${x.ok}/${x.n}問 正解！`:`${pc(x.pre)} → ${pc(x.acc)} にアップ！`}`));
  else li("#dayUp",r.n?"たくさん解くと、ここに出てくるよ":"これから見つけよう！");
  if(r.low.length)r.low.forEach(x=>li("#dayLow",`「${T[x.skill].n}」 今日 ${x.ok}/${x.n}問。途中式を思い出して、もう一回やってみよう`));
  else li("#dayLow",r.n?"なし！ この調子✨":"これから見つけよう！");
}
// 記録を消す：日別の学習記録と、スキルごとの正答率だけ（星・ランク・着せ替えは残す）
$("#dayDel").onclick=()=>{
  if(!confirm("今日の学習レポートの元になる記録（日別の記録と、スキルごとの正解の記録）をすべて消します。星・ランク・着せ替えは消えません。消してもいい？"))return;
  Store.remove(daysKey());Store.remove(statsKey());days=[];stats={};drawDay();sr("記録を消しました");
};

export function saveRec(r){
  myRecs.unshift(r);
  const oops=e=>{console.error(e);$("#rW").textContent+="（記録の保存に失敗しました）"};
  cloud.addRecord(r).catch(oops);
  const g=xpOf(r),r0=rankOf(myXp);
  myXp+=g;cloud.addXp(g).catch(oops);
  const r1=rankOf(myXp);
  $("#rR").textContent=r1>r0?`🎉 RANK UP！ ランク${r0} → ${r1}（+${g} XP）`:`+${g} XP　ランク${r1}`;
  $("#rR").classList.toggle("up",r1>r0);
}

/* ---------- ニックネームの画面 ---------- */
export let authMode;
// m: "start"（はじめてニックネームを決める）・"rename"（ニックネームを変える）
export function openAuth(m){
  authMode=m;
  $("#authT").textContent=m==="rename"?"ニックネームを変える":"はじめまして！";
  $("#aGo").textContent=m==="rename"?"変える":"はじめる";
  $("#aErr").textContent="";$("#aName").value=m==="rename"?me.name:"";
  screen("auth");$("#aName").focus();
}
$("#authF").onsubmit=async e=>{
  e.preventDefault();
  const name=$("#aName").value.trim();
  if(!name){$("#aErr").textContent="ニックネームを入れてね";return}
  const u=await(authMode==="rename"?cloud.rename(name):cloud.register(name));
  await setUser(u);goMap();
};
$("#goReg").onclick=()=>openAuth("start");
$("#authBack").onclick=()=>authMode==="rename"?goMap():screen("open");
$("#goPlay").onclick=()=>{audio();goMap()};
$("#mOut").onclick=()=>openAuth("rename");

/* ---------- 起動 ----------
   config: 設定（src/config.js）、problems: 問題づくり（src/problems.js）。ドパマス＋は src/plus/ のものを渡す */
export async function boot(config,problems){
  setApp(config,problems);
  applyCalm();drawFloats();
  await setUser(await startStorage());
  initPwa({busy:()=>running});  // ホーム画面に追加・オフライン・更新のお知らせ（src/pwa.js）
}

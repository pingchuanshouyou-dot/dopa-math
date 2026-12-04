/* Dopa-Math ホーム画面に追加（PWA）：
   ・Service Worker（src/sw.js → dist/sw.js）を登録して、オフラインでも遊べるようにする
   ・新しいバージョンが入ったら、画面の下に「新しいバージョンがあります。［更新］」を出す。押さなくても次の起動で入れ替わる
   ・iPhone・iPad の Safari：はじめて開いたときに1回だけ、「共有 → ホーム画面に追加」のやり方を絵で見せる
   ・Android（Chrome など）：beforeinstallprompt が来たら、オープニングに「ホーム画面に追加」ボタンを出す
   iPhone アプリ（Capacitor）の中では、どれもしない。開発中（npm run dev）は Service Worker を登録しない */
import { $, APP } from "./app.js";
import { IN_APP } from "./device.js";
import { Store } from "./storage.js";

// ホーム画面から開いている（アプリとして動いている）か
export const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
// iPhone・iPad の Safari か（ほかのブラウザやアプリの中のブラウザは、ホーム画面に追加のやり方がちがうので出さない）。
// iPad の Safari は Mac のふりをするので、タッチできるかで見分ける
export function iosSafari(ua=navigator.userAgent,touch=navigator.maxTouchPoints){
  const ios=/iPhone|iPod|iPad/.test(ua)||(/Macintosh/.test(ua)&&touch>1);
  return ios&&/Version\/[\d.]+.*Safari\//.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|Line\/|FBAN|FBAV|Instagram|YaBrowser|DuckDuckGo/.test(ua);
}

/* ---------- Android：ホーム画面に追加ボタン ---------- */
let installEv=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEv=e;showInstall()});
addEventListener("appinstalled",()=>{installEv=null;showInstall()});
function showInstall(){const b=$("#a2hs");if(b)b.hidden=!installEv||IN_APP||standalone()}

/* ---------- iPhone：ホーム画面に追加のやり方（1回だけ） ---------- */
// 絵は自作の簡単な図形（共有ボタン＝四角から上向きの矢印、ホーム画面に追加＝四角の中に＋）
const SHARE=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H6v12h12V9h-2" class="ln"/><path d="M12 15V3M8 7l4-4 4 4" class="ln"/></svg>`;
const ADD=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" class="ln"/><path d="M12 8v8M8 12h8" class="ln"/></svg>`;
const STEP1=`<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="22" y="6" width="76" height="138" rx="14" class="ph"/><rect x="28" y="20" width="64" height="96" rx="4" class="sc"/>
  <rect x="28" y="120" width="64" height="16" rx="3" class="bar"/><circle cx="60" cy="128" r="10" class="hl"/>
  <g transform="translate(53 121) scale(.58)"><path d="M8 9H6v12h12V9h-2" class="ln"/><path d="M12 15V3M8 7l4-4 4 4" class="ln"/></g>
  <path d="M60 86v18m-7-7 7 7 7-7" class="arr"/></svg>`;
const STEP2=`<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="10" y="22" width="100" height="112" rx="12" class="sh"/>
  <rect x="20" y="34" width="80" height="16" rx="4" class="row"/><rect x="20" y="56" width="80" height="16" rx="4" class="row"/>
  <rect x="16" y="78" width="88" height="22" rx="6" class="hl"/><rect x="24" y="83" width="12" height="12" rx="3" class="ln"/><path d="M30 86v6M27 89h6" class="ln"/>
  <rect x="42" y="86" width="52" height="6" rx="3" class="tx"/><rect x="20" y="108" width="80" height="16" rx="4" class="row"/></svg>`;
const STEP3=`<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="22" y="6" width="76" height="138" rx="14" class="ph"/><rect x="28" y="20" width="64" height="96" rx="4" class="sc"/>
  <rect x="34" y="28" width="22" height="8" rx="4" class="row"/><rect x="66" y="24" width="22" height="16" rx="8" class="hl"/>
  <rect x="38" y="52" width="44" height="44" rx="11" class="app"/><path d="M53 74h14M60 67v14" class="ln w"/>
  <path d="M86 54c6-6 6-14 0-20" class="arr"/></svg>`;
function guideHtml(){
  return `<h2 id="iosgH">ホーム画面に追加しよう</h2>
  <p class="iosgsub">アプリみたいに、すぐ開けるよ。インターネットがなくても遊べるよ。</p>
  <ol class="iosgst">
    <li>${STEP1}<span><b>①</b> 下の ${SHARE} 共有ボタンをタップ<small>（iPad は右上）</small></span></li>
    <li>${STEP2}<span><b>②</b> ${ADD}「ホーム画面に追加」をえらぶ<small>（下にスクロールすると出てくるよ）</small></span></li>
    <li>${STEP3}<span><b>③</b> 右上の「追加」をタップ</span></li>
  </ol>
  <button class="cta" id="iosgOk" type="button">わかった</button>`;
}
const guideKey=()=>APP.key+"-a2hs-guide";
export function showGuide(){
  let g=$("#iosg");
  if(!g){g=document.createElement("div");g.id="iosg";g.className="iosg";g.setAttribute("role","dialog");g.setAttribute("aria-modal","true");g.setAttribute("aria-labelledby","iosgH");
    g.innerHTML=guideHtml();document.body.appendChild(g);$("#iosgOk").onclick=closeGuide}
  g.hidden=false;$("#open").inert=true;Store.set(guideKey(),"1");$("#iosgOk").focus();
}
export function closeGuide(){const g=$("#iosg");if(!g||g.hidden)return;g.hidden=true;$("#open").inert=false;[...document.querySelectorAll("#open .cta")].find(b=>b.offsetParent)?.focus()}
addEventListener("keydown",e=>{if(e.key==="Escape"&&$("#iosg")&&!$("#iosg").hidden){e.preventDefault();closeGuide()}});

/* ---------- 更新のお知らせ ---------- */
let busyF=()=>false;
function offer(reg){
  let b=$("#upd");
  if(!b){b=document.createElement("div");b.id="upd";b.className="upd";b.hidden=true;b.setAttribute("role","status");
    b.innerHTML=`<span>新しいバージョンがあります。</span><button type="button" id="updGo">更新</button>`;document.body.appendChild(b);
    $("#updGo").onclick=()=>{$("#updGo").disabled=true;reg.waiting?.postMessage("update")}}
  // ステージの途中では出さない（押すと読み込み直すので）。終わったら出す
  const show=()=>{if(busyF())setTimeout(show,2000);else b.hidden=false};show();
}
function registerSw(){
  const sw=navigator.serviceWorker,hadCtrl=!!sw.controller;let ctrl=sw.controller,reloading=false;
  // 新しい版に入れ替わったら読み込み直す（はじめて入れたときは、今のページのままでよいので何もしない）
  sw.addEventListener("controllerchange",()=>{const was=ctrl;ctrl=sw.controller;if(!was||reloading)return;reloading=true;location.reload()});
  // sw.js は、ビルドした JS（assets/）の1つ上の、アプリのいちばん上の場所にある。ドパマス＋も同じものを使う
  const at="../sw.js";
  sw.register(new URL(at,import.meta.url)).then(reg=>{
    // 前に開いていたときに見つけて入れておいた新しい版は、この起動で入れ替える
    if(reg.waiting&&hadCtrl&&!busyF()){reg.waiting.postMessage("update");return}
    const watch=w=>w&&w.addEventListener("statechange",()=>{if(w.state==="installed"&&sw.controller)offer(reg)});
    watch(reg.installing);
    reg.addEventListener("updatefound",()=>watch(reg.installing));
    if(reg.waiting&&hadCtrl)offer(reg);
    // ホーム画面のアプリは閉じずに裏にいることが多いので、もどってきたときにも新しい版を見に行く
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")reg.update().catch(()=>{})});
  }).catch(e=>console.warn("Service Worker を登録できませんでした",e));
}

// 起動のとき（src/main.js の boot）に1回。busy: ステージの途中か
export function initPwa({busy}={}){
  if(IN_APP)return;
  if(busy)busyF=busy;
  // Android のボタン（オープニングの下のほう）
  if(!$("#a2hs")){const b=document.createElement("button");b.id="a2hs";b.className="a2hs";b.type="button";b.hidden=true;b.textContent="📲 ホーム画面に追加";
    b.onclick=async()=>{const e=installEv;if(!e)return;installEv=null;showInstall();try{await e.prompt();await e.userChoice}catch(x){}};
    $("#opNote").after(b)}
  showInstall();
  if(iosSafari()&&!standalone()&&!Store.get(guideKey()))showGuide();
  if(import.meta.env.PROD&&"serviceWorker" in navigator)registerSw();
}

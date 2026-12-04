/* Dopa-Math 端末の機能の窓口：振動・共有・保存・音の扱い。
   iPhone アプリ（Capacitor）の中ではネイティブの機能を、ブラウザではブラウザの機能を使う。
   ほかのファイルは navigator.vibrate などを直接さわらず、ここを通す（保存は src/storage.js）。
   アプリにするときに入れるプラグイン: @capacitor/haptics・@capacitor/share・@capacitor/preferences */

// iPhone アプリ（Capacitor）の中で動いているか
export const IN_APP=typeof window!=="undefined"&&!!window.Capacitor?.isNativePlatform?.();
// Capacitor のプラグイン（アプリの中で、そのプラグインが入っているときだけある）
export const plugin=n=>IN_APP?window.Capacitor.Plugins?.[n]||null:null;

/* ---------- 振動 ----------
   tap: キーを押した  ok: 正解  ng: まちがい・時間切れ  crit: クリティカル
   iPhone のブラウザには振動の機能がないので、アプリの中ではネイティブの触覚フィードバックを使う */
const BUZZ={tap:null,ok:12,ng:[30,30,30],crit:[20,20,40]};  // ブラウザ（Android など）用。キーを押すたびの振動はブラウザではしない
export function haptic(kind){
  const H=plugin("Haptics");
  if(H){
    const p=kind==="ng"?H.notification({type:"ERROR"}):H.impact({style:{tap:"LIGHT",ok:"MEDIUM",crit:"HEAVY"}[kind]});
    p?.catch?.(()=>{});
    return;
  }
  // 振動できない環境（iPhone の Safari など）では何もしない。代わりに画面の動き（正解ではずむ・まちがいでゆれる）で伝える
  if(BUZZ[kind]&&typeof navigator.vibrate==="function"){try{navigator.vibrate(BUZZ[kind])}catch(e){}}
}

/* ---------- 共有 ----------
   第一は端末の共有機能（アプリの中は iOS の共有シート、ブラウザは Web Share API）。使えなければ LINE で送るページを開く
   （外のサイトへ移るのはここだけ。押したときだけ）。p: {title, text, url}。
   返す値："shared"（共有した）・"cancel"（共有の画面でやめた）・"line"（LINE のページを開いた） */
export const canShare=()=>!!plugin("Share")||typeof navigator.share==="function";
export async function shareOut(p){
  const S=plugin("Share");
  if(S){try{await S.share({title:p.title,text:p.text,url:p.url||undefined,dialogTitle:p.title});return "shared"}catch(e){return "cancel"}}
  if(typeof navigator.share==="function"){
    const d={title:p.title,text:p.text,...(p.url?{url:p.url}:{})};
    try{await navigator.share(d);return "shared"}catch(e){if(e.name==="AbortError")return "cancel"}  // ほかのエラー（使えない形など）は LINE へ
  }
  // LINE は、ページの中から通信するのではなく、リンク（a 要素）で LINE のページへ移る（Content-Security-Policy の connect-src 'none' のまま使える）
  const a=document.createElement("a");
  a.href="https://line.me/R/msg/text/?"+encodeURIComponent(p.text+(p.url?"\n"+p.url:""));a.target="_blank";a.rel="noopener noreferrer";
  document.body.appendChild(a);a.click();a.remove();
  return "line";
}
// 文をコピーする。できたら true
export async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true}catch(e){}
  // クリップボードの機能が使えないときは、見えない入力欄に入れてコピーする
  const x=document.createElement("textarea");x.value=t;x.setAttribute("readonly","");x.className="sr";
  document.body.appendChild(x);x.select();let ok=false;try{ok=document.execCommand("copy")}catch(e){}x.remove();return ok;
}

/* ---------- 音の扱い ----------
   効果音とBGMは、iPhone の消音スイッチ（マナーモード）に従い、ほかのアプリの音楽も止めない（ambient）。
   授業中や電車で急に鳴らないように。アプリの中では、ネイティブ側でも AVAudioSession を ambient にする */
try{if(navigator.audioSession)navigator.audioSession.type="ambient"}catch(e){}

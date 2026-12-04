/* Dopa-Math アプリごとに変わるもの：設定（src/config.js）と問題づくり（src/problems.js）。
   ドパマスとドパマス＋は、画面のコード（main.js・screens.js…）は同じで、ここに渡す中身だけがちがう。
   ページの最初に setApp() で中身を入れる。ほかのファイルはここから import して使う */
export const $=s=>document.querySelector(s);
/* innerHTML で作った要素の見た目（位置・色など）は style="…" ではなく data-css="…" に書いて、入れた後にこれを呼ぶ。
   Content-Security-Policy（style-src 'self'）では HTML の style 属性が使えないため。JS から style を書きかえるのは使える */
export function css(root){root.querySelectorAll("[data-css]").forEach(e=>{e.style.cssText=e.dataset.css;e.removeAttribute("data-css")});return root}

// 設定（ゲームバランスなど）
export let APP,TIERS,NORMAL_N,BOSS_HP,WEAK,DAILY,LIMIT,QUICK,BASE_DMG,MISS3,MISS2;
// 問題づくり。hintFor（型ごとのヒントの一言）はドパマス＋だけにある。pointFor は解説の「ここがポイント」、courseOf は学習の記録のコース
export let T,WORLDS,build,makeQ,weaken,shape,html,text,chunk,clashes,hintFor,stageName,stageTopic,rnd,pointFor,courseOf;

export function setApp(config,problems){
  ({APP,TIERS,NORMAL_N,BOSS_HP,WEAK,DAILY,LIMIT,QUICK,BASE_DMG,MISS3,MISS2}=config);
  ({T,WORLDS,build,makeQ,weaken,shape,html,text,chunk,clashes,hintFor,stageName,stageTopic,rnd,pointFor,courseOf}=problems);
}

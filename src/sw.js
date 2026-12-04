/* Dopa-Math の Service Worker：アプリ本体（HTML・JS・CSS・アイコンなど）を端末に入れておき、オフラインでも遊べるようにする。
   これはひな形。npm run build のときに vite.config.mjs（serviceWorker）が、__VERSION__ と __FILES__ を
   ビルドした結果のファイルの一覧に書きかえて dist/sw.js にする（ドパマスとドパマス＋で1つ）。
   ・外とは通信しない：同じ場所（このアプリ）のファイルだけをあつかい、ほかへのリクエストにはさわらない
   ・更新：ファイルが1つでも変わると __VERSION__ が変わる。ブラウザは起動のときに sw.js を見に行き、
     新しい版を見つけると裏で全部を入れておいて「待ち」にする。画面の「更新」を押すか、次に起動したときに入れ替わる（src/pwa.js） */
const VERSION = "__VERSION__";
const FILES = __FILES__;  // sw.js の場所からの相対パス。"./" と "plus/" は index.html と同じもの
const PREFIX = "dopamath:" + self.registration.scope + ":";  // 同じドメインのほかのアプリのキャッシュと混ざらないように
const CACHE = PREFIX + VERSION;

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(async f => {
      // cache: "reload"：ブラウザのふつうのキャッシュ（古いかもしれない）を通さず、今のファイルを取りに行く
      const res = await fetch(new Request(f, { cache: "reload" }));
      if (!res.ok) throw new Error(f + " を取りに行けませんでした（" + res.status + "）");
      // Cloudflare Pages は /index.html → / や /parents.html → /parents のように、別の URL へ案内（リダイレクト）してから返す。
      // 案内された後の返事をそのまま画面を開くのに使うとブラウザがエラーにするので、中身だけの返事に作り直して入れる
      await c.put(f, res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res);
    }));
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// 画面の「更新」が押されたら、待っている新しい版にすぐ入れ替わる
self.addEventListener("message", e => { if (e.data === "update") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;  // 外へのリクエストにはさわらない（そもそも出さない）
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    // 画面を開くとき：/plus → plus/index.html、/parents（Cloudflare Pages の「.html を付けない」URL）→ parents.html も探す
    const alt = r.mode === "navigate" ? [new URL("index.html", u.pathname.endsWith("/") ? u.href : u.href + "/").href, ...(u.pathname.endsWith("/") ? [] : [u.origin + u.pathname + ".html"])] : [];
    let hit = await c.match(r, { ignoreSearch: true });
    for (const a of alt) hit = hit || await c.match(a, { ignoreSearch: true });
    return hit || fetch(r);  // 入れていないファイル（同じ場所のものだけ）は、ふつうに取りに行く
  })());
});

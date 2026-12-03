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
  // cache: "reload"：ブラウザのふつうのキャッシュ（古いかもしれない）を通さず、今のファイルを取りに行く
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))));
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
    const hit = await c.match(r, { ignoreSearch: true }) ||
      (r.mode === "navigate" && await c.match(new URL("index.html", u.href.endsWith("/") ? u.href : u.href + "/").href));
    return hit || fetch(r);  // 入れていないファイル（同じ場所のものだけ）は、ふつうに取りに行く
  })());
});

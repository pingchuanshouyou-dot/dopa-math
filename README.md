# Dopa-Math

中学1年生の「正負の数」の計算を、ゲーム感覚でサクサク反復練習するWebアプリです。
勉強が苦手でも続けられるように、テンポのいい入力・ボス戦・ごほうび演出を詰め込んでいます。

- 公開ページ（Cloudflare Pages）: https://dopa-math.pages.dev/ （公開の設定をした後。下の「公開（デプロイ）」）
- アカウントなし。ニックネームと記録は、遊んでいる端末の中だけに保存します（外部のサービス・CDN・フォント・計測は使いません）
- 作り：Vite ＋ 素の JavaScript（フレームワークなし）。ビルドすると静的ファイルだけになります

**手順書**：[ローカルで見る](#ローカルで見る)（起動のしかた）→ [テスト](#テスト) → [公開（デプロイ）](#公開デプロイ) → [独自ドメインを付ける（任意）](#独自ドメインを付ける任意)。公開の前は [docs/release-checklist.md](docs/release-checklist.md) を1つずつ確かめます。

## 遊び方

1. オープニング画面で「▶ はじめる」を押して、ニックネームを決める
2. ワールドマップでステージを選ぶ
3. 式の答えを専用テンキーで入力。エンター不要で、正しい答えを打ち切った瞬間に正解
4. ステージをクリアすると星（★1〜3）がもらえ、★2以上で次のステージが開く

## 主な機能

| 機能 | 内容 |
|---|---|
| 専用テンキー | `0〜9`・`−`・`C` の12キー。押すとぷにっと弾み、💗✨が浮かぶ |
| 瞬間判定 | 正解を打ち切った瞬間に判定し、0.1秒で次の問題へ |
| 制限時間 | 1問ごとのタイマー。3秒以内の正解はスコア・ダメージ1.5倍。時間切れでも解説が出る（責めない） |
| 💡 途中式の解説 | まちがえたとき・時間切れのとき、下からシートが出て「おしい！」と正解の式・途中式（①②③…）・ここがポイントを見せる。自動では閉じず「次へ」で次の問題へ。ハートや GAME OVER はなく、まちがえて終わるのはコンボと FEVER だけ。星はまちがえた回数で決まる |
| ヒント | 3秒入力がないと、最初に計算する所（ピンク）とぶつかる符号（水色）が光り、一言ガイドが出る |
| 🧪 弱体化 | 1ステージ3回まで。式の形と符号はそのままで、数字だけ1〜2に小さくする |
| ボス戦 | 各ワールドの4面と7面。コンボで与えるダメージが増え、FEVER中はクリティカル。ボスが吹き出しでしゃべる |
| 認定証カード | 結果画面に、称号・星・反射神経ランク・成績をまとめたスクショ向けカード |
| ランク | 1〜100。先のワールドほど、速く正確に解くほどXPがたまる |
| 着せ替え | 星の合計やランクで、ラテ・水色・ネオン・推し色のテーマが解放される |
| ごほうびゲージ | 今日の正解数でたまるゲージ（％表示）。FEVER中は2倍でたまる |
| 🔥 連続記録 | 何日続けて遊んだかをマップに表示 |
| 📒 今日の学習レポート | 結果画面の下に、今日の問題数・正解率・伸びたスキル・もう少しのスキル。日別の記録（日付・コース・問題数・正解数・スキル別の正答数と出題数）は端末の中だけに保存し、「記録を消す」で全部消せる |
| 記録 | 遊んだ日時・問題数・計算時間・最大コンボ・スコアを一覧表示 |
| 保護者メニュー | 名前メニューから。開く前に保護者ゲート（生まれた年を西暦で入力、20歳以上なら通す）。今日の学習時間、1日の目安時間（標準30分、こえたら遊べないようにもできる）、「ひと休みしよう」の画面の間かく（標準10分）、演出をおさえる |
| 🍵 ひと休み | 続けて10分遊ぶと、ステージの途中でも「ひと休みしよう」の画面が出る。ボタンを押すまで閉じず、その間は時間が止まる。「続ける」で同じ問題の続きから。その日はまた10分ごとに出る（5分以上あいたら休憩したとみなす） |
| 🌙 演出をおさえる | 名前メニュー（だれでも）と保護者メニューで切りかえ。背景の動き・画面のゆれ・紙吹雪などの粒子を止める。端末の「視差効果を減らす」がオンなら最初からオン。フィーバーの背景は、オフのときも6秒かけてゆっくり色が変わるだけ（点滅しない） |
| 📲 ホーム画面に追加 | アプリのように全画面で開ける。一度開けば、ネットにつながなくても遊べる。iPhone の Safari では、はじめて開いたときに1回だけ「共有 → ホーム画面に追加」のやり方を絵で見せる。Android では「ホーム画面に追加」ボタンが出る。新しい版が出たら画面の下に「新しいバージョンがあります。［更新］」（ステージの途中では出さない） |
| 👪 保護者の方へ | トップ画面の下のリンク。`parents.html`（目的・保存するもの・演出の意図・時間の相談先）、`privacy.html`、`terms.html` |
| 📝 今日の学習レポートを送る | トップ（オープニング）と結果画面の「📝 今日の学習レポート」から、保護者に見せる短い文を送る。文面は「今日はドパマスで◯問、正解率◯％。最大◯コンボ！」とアプリのページのリンクだけ（名前や端末の情報は入らない）。送り方は端末の共有機能（Web Share API）→ 使えなければ LINE で送るページ。📋 コピーのボタンもある |

## ワールド構成

| ワールド | テーマ | 内容 |
|---|---|---|
| 1 マイナスの草原 | カッコなしの加減 | 答えが負になる計算、負から始まる計算、3つの数の加減 |
| 2 カッコの迷宮 | カッコの攻略 | `+(+)`・`−(−)` の符号変換、カッコ付きの掛け算入門 |
| 3 反転の火山 | 正負の乗除 | 九九を使った掛け算・割り算、0の計算、2乗、3つの数の掛け算 |
| 4 四則の要塞 | 計算の順序 | 掛け算・割り算が先、カッコの中が先 |
| 5 魔王の城 | 分数と総まとめ | 同じ分母の加減、分母が消える掛け算、逆数の割り算、全ワールドのまとめ |

各ワールドは7ステージ（4面が中ボス、7面が大ボス）。答えはすべて整数になるように問題を作っています。

## ドパマス＋（積分）

ドパマスと同じ画面・仕組みのまま、数学IIIの積分を出す姉妹アプリです。`plus/` フォルダに入っています。

- 公開ページ: https://pingchuanshouyou-dot.github.io/dopa-math/plus/
- 積分の答えは式なので、**答えの式に1つだけ穴 □ をあけ、穴に入る整数をテンキーで打つ**形にしています（例：`∫ 6x² dx = □x³ + C` → `2`）
- 記録・ニックネーム・着せ替えはドパマスと別々に保存されます

| ワールド | テーマ | 内容 |
|---|---|---|
| 1 べき乗の草原 | 基本の関数 | xⁿ、多項式、sin・cos、eˣ と 1/x、1/x²・√x |
| 2 合成の渓谷 | (ax+b) のかたまり | (ax+b)ⁿ、e^(ax+b)、sin・cos(ax+b)、1/(ax+b)、√(ax+b) |
| 3 置換の森 | 置換積分 | x(x²+c)ⁿ、x e^(x²)、sinⁿx cos x、分子が分母の微分、(log x)ⁿ/x・eˣ(eˣ+c)ⁿ |
| 4 部分の洞窟 | 部分積分 | (x+k)eˣ・x e^(ax)、(x+k)sin・cos、log x・xⁿ log x、x² eˣ（2回）、eˣ sin・cos |
| 5 定積分の天空城 | 定積分と総まとめ | 多項式、sin・cos・1/x、答えが 1/n になる定積分、部分積分の定積分、全部のまとめ |

ドパマスとちがうのは次のファイルだけで、プレイ・画面・保存のしくみ（`src/main.js` など）と見た目（`src/style.css`）はドパマスのものを共有しています。ドパマスを直すと、ドパマス＋も同じように直ります。

```
plus/index.html          画面の骨組み（タイトルなどの文字と、読み込むファイル）
src/plus/plus.css        積分記号・定積分の端・答えの穴 □ の見た目
src/plus/config.js       名前・保存場所・称号・制限時間（積分は考える時間が長いので長め）など
src/plus/problems.js     積分の問題づくり。T の各型は短い記法で式を書く（ファイルの先頭に説明あり）
```

## ファイル構成

```
index.html          画面の骨組み（各画面のHTML）。最後の <script type="module"> で設定と問題づくりを選んで起動する
plus/index.html     ドパマス＋の画面の骨組み
src/
  main.js           画面の制御と入力（出題・制限時間・ヒント・弱体化・判定・テンキー・ボス・結果、ニックネーム、起動）
  problems.js       問題づくり（計算・式の表示・ヒントの場所・弱体化・ワールド表）。DOMにさわらない純粋な関数。乱数は引数で差し替えられる
  learner.js        スキル（問題の型）ごとの正答率の記録と、難しさの決め方（いまは記録だけ）
  audio.js          効果音・BGM
  style.css         見た目（色・ダークモード・着せ替え・プレイ画面・ほかの画面）
  screens.js        マップ・連続記録・ランク・名前メニュー・着せ替え・記録
  parent.js         保護者メニュー（保護者ゲート・目安時間・ひと休みの画面・演出をおさえる）
  storage.js        保存（この端末の中だけ。ブラウザは localStorage、アプリは Preferences）
  share.js          今日の学習レポートの文面（数だけから作る）と、送る・コピーのシート
  pwa.js            ホーム画面に追加（Service Worker の登録・更新のお知らせ・iPhone の案内・Android のボタン）
  sw.js             Service Worker のひな形。ビルドのときにファイルの一覧と版の番号を入れて dist/sw.js になる
  device.js         端末の機能の窓口（振動・共有・音の扱い）。アプリの中ではネイティブ、ブラウザではブラウザの機能を使う
  app.js            アプリごとに変わるもの（設定と問題づくり）を、ほかのファイルに配る
  config.js         ゲームバランスの数字・名前・称号
  plus/             ドパマス＋だけのもの（上の「ドパマス＋」を参照）
tests/              テスト（下の「テスト」を参照）
scripts/icons.mjs   アイコンを作る（node scripts/icons.mjs）。色と簡単な図形だけで描く
scripts/ogp.mjs     リンクのプレビュー画像（public/ogp.png・public/plus/ogp.png、1200×630）を作る（node scripts/ogp.mjs）。図形と文字だけ
public/             そのまま配信するもの：アイコン・manifest、保護者向けページ（parents.html・privacy.html・terms.html・legal.css）
vite.config.mjs     Vite の設定（2ページのビルド、Content-Security-Policy、Service Worker、テストの設定）
```

- JSは `import`/`export` を使うモジュールです。ビルドしなくても、http で配信すればそのまま動きます（`index.html` のダブルクリック＝`file://` では動きません。下の「ローカルで見る」を使ってください）。
- `npm run build` で `dist/` にビルドすると、ファイル名に中身から決まる番号が付くので、スマホに古いファイルが残って新旧が混ざることがありません。

## ローカルで見る

最初に1回だけ準備をします（[Node.js](https://nodejs.org/) 22 以上が必要。GitHub Actions も 22 で動かしています）。

```
git clone https://github.com/pingchuanshouyou-dot/dopa-math.git
cd dopa-math
npm install
```

| 見たいもの | やり方 |
|---|---|
| 作りながら見る | `npm run dev` → 表示された `http://localhost:5173/` を開く（ドパマス＋は `/plus/`）。ファイルを保存するとすぐ反映される |
| 公開するものを見る | `npm run build` → `npm run preview` → `http://localhost:4173/`。CSP・オフライン（Service Worker）はこちらで動く |
| Cloudflare Pages と同じ形で見る（任意） | `npm run build` → `npx wrangler pages dev dist` → `http://localhost:8788/`。`public/_headers` のヘッダーや、`/parents.html` → `/parents` の移動も本番と同じになる |
| PCでスマホの見た目を見る | Chromeで開いて右クリック →「検証」→ 左上のスマホのアイコン → 機種を「iPhone SE」（375×667）にする。いちばん小さい画面は 320×568（初代 iPhone SE）まで確かめています |
| 同じWi-Fiのスマホで見る | `npm run dev -- --host` → 表示された `http://192.168.…:5173/` をスマホで開く |

開く場所（localhost・公開ページなど）がちがうと、記録やニックネームは別々になります。テスト用のデータが本番に混ざらないので安心です。

## スマホで確認する

1. **公開前：Claudeのプレビューページ**
   作業中の版（`develop`）を、Claudeが1つのページにまとめて claude.ai に公開します。届いたリンクを、claude.ai にログインしたスマホで開くだけです。
   - 本人（と共有した人）だけが見られるページです
2. **公開後：本番（Cloudflare Pages）**
   `develop` を `main` に取り込むと自動で公開されます（下の「公開（デプロイ）」）。公開ページをスマホで開いて最終確認します。
   - 反映まで2〜3分かかります（GitHub の「Actions」で進み具合が見られます）。ホーム画面に追加したアプリは、次に開いたときに「新しいバージョンがあります。更新」が出ます

## iPhone の Safari・ホーム画面に追加（PWA）

| こまること | どうしているか |
|---|---|
| 最初は音が出ない | 最初にさわったとき（タップ・キー）に音の準備をする（`src/audio.js`）。消音スイッチ（マナーモード）で鳴らない端末もあるので、初めてのステージで1回だけ「音が出ないときは…」のお知らせを出す（タップか7秒で消える） |
| 振動できない | `navigator.vibrate` がない端末では何もしない。代わりに正解でカードが小さくはずみ、まちがいで画面がゆれる（「視差効果を減らす」がオンなら動かさない） |
| アドレスバーの出入りで高さが変わる | `100vh` ではなく `100dvh`（今見えている高さ）を使う。ノッチ・ホームバーの分は `env(safe-area-inset-*)` で余白を取る |
| スワイプやダブルタップで画面が動く | カードとテンキーの上は `touch-action:none`、ほかは `manipulation`（ダブルタップで拡大しない）。長押しで文字を選ばない。2本指の拡大はステージ中だけ止める（ほかの画面では見えにくい人のために拡大できる） |
| 長い式がはみ出す | 式の文字は、カードの幅とヒントの行に収まるまで自動で小さくする（いちばん小さくて14px）。ドパマスは必ず1行、ドパマス＋は2行まで |
| ホーム画面に追加 | `public/manifest.webmanifest`（名前・日本語・standalone・テーマ色・背景色・アイコン 192／512／maskable）。ドパマス＋は `public/plus/` に別のアプリとして用意。iPhone 向けに `apple-touch-icon`（180px）・`apple-mobile-web-app-capable`・ステータスバーの色（`black-translucent`：背景の色が時計の所まで続く） |
| やり方がわからない | iPhone・iPad の Safari では、はじめて開いたときに1回だけ、下からせり上がる案内で「① 共有ボタン → ②「ホーム画面に追加」→ ③「追加」」を絵で見せる（Chrome など Safari 以外・ホーム画面から開いたときは出さない）。Android などでは `beforeinstallprompt` が来たら、オープニングに「📲 ホーム画面に追加」ボタンを出す |
| オフライン | Service Worker（`src/sw.js` → `dist/sw.js`）が、アプリ本体（HTML・JS・CSS・アイコン・manifest・保護者向けページ）を全部端末に入れておく。ドパマスとドパマス＋で1つ |
| 更新 | ファイルが1つでも変わると、`dist/sw.js` の版の番号が変わる。起動のとき（ホーム画面のアプリにもどってきたときも）に新しい版を見つけたら裏で入れておき、画面の下に「新しいバージョンがあります。［更新］」を出す。押すとすぐ、押さなくても次に起動したときに入れ替わる。ステージの途中では出さない |

アイコンは `node scripts/icons.mjs` で作ります（ドパマス：白い＋と黄色い−、ドパマス＋：∫ の形と黄色い＋。文字やキャラクターは使わない）。maskable は絵を真ん中の円の中に収めています。

- Safari の画面のはしから指でなぞる「戻る」は、Webページからは止められません（ホーム画面から開いたときは起きません）
- ホーム画面から開いたときの記録は、Safari で開いたときとは別に保存されます（iOS の決まり）
- Service Worker は `npm run build` したものだけで動きます（`npm run dev` では登録しない）。`https://` か `localhost` でないと動きません（GitHub Pages は https）
- `manifest`・アイコン・`sw.js` は `npm run build` した `dist/` に入ります。公開するときは `dist/` を配信してください

## iPhone アプリにするとき（Capacitor）

アプリは [Capacitor](https://capacitorjs.com/) で、このリポジトリの HTML・CSS・JS をそのままアプリの中に入れて作る予定です（ネットにつながなくても遊べます）。
端末の機能は `src/device.js`（保存は `src/storage.js`）にまとめてあり、アプリの中では次のプラグインを、ブラウザではブラウザの機能を自動で使い分けます。

| 機能 | アプリの中 | ブラウザ |
|---|---|---|
| 振動 | `@capacitor/haptics`（キーを押す・正解・まちがい・クリティカルで強さを変える） | `navigator.vibrate`（iPhone のブラウザは振動できない） |
| 学習レポートを送る | `@capacitor/share`（iOS の共有シート） | Web Share API → なければ LINE。コピーもできる |
| 記録の保存 | `@capacitor/preferences`（iOS が勝手に消さない保存場所） | localStorage |
| 音 | 消音スイッチ（マナーモード）に従い、ほかのアプリの音楽を止めない | 同じ（`navigator.audioSession.type = "ambient"`） |

アプリにするときにネイティブ側でやること（Mac と Xcode が必要）:

- 上の3つのプラグインを入れる
- `AVAudioSession` のカテゴリを `ambient` にする（消音スイッチに従い、ほかのアプリの音を止めない）
- アプリが裏に回ったら音を止め、戻ったら再開する処理は `src/audio.js` に入っている

## リンクのプレビュー（OGP・X のカード）

`index.html`（ドパマス＋は `plus/index.html`）に、タイトル・説明・画像の `og:*` と `twitter:*` を入れています。画像は `public/ogp.png`（1200×630。`node scripts/ogp.mjs` で作る）。

- 画像と URL は `https://` から始まる公開ページの URL で書く必要があるので、`vite.config.mjs` の `SITE`（今は `https://dopa-math.pages.dev/`）がビルドのときに `%SITE%` に入ります。公開する場所を変えたら、GitHub の Variables の `DM_SITE_URL` を変えます（下の「公開（デプロイ）」）
- 学習レポートに付けるリンクも同じ `SITE` です

## 子ども向けの安全

- **外と通信しない**：外のフォント・CDN・計測・広告は使いません。ビルドした HTML に Content-Security-Policy を `<meta>` で入れ、Cloudflare Pages ではヘッダーでも送ります（`public/_headers`。下の「公開（デプロイ）」）。
  `default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'none'`（ほかに `object-src 'none'`・`frame-src 'none'`・`form-action 'none'` など）。中身は `vite.config.mjs` の `CSP`
  - オフライン用の Service Worker のために `worker-src 'self'`。Service Worker は同じ場所のファイルだけをあつかい、外へのリクエストにはさわりません
  - `npm run dev` では入れません（Vite の自動更新が通信を使うため）。公開するのは `npm run build` した `dist/` です
  - HTML に `style="…"` や `<script>` の直書きは使えません。JS で作る要素の位置や色は `data-css="…"` に書いて `css()`（`src/app.js`）で入れます
  - 外へ移るのは、学習レポートを LINE で送るときのリンク（a 要素）だけ。ページの中からの通信ではありません
- **保護者向けページ**：`public/parents.html`・`privacy.html`・`terms.html`。**法律の専門家による確認の前のたたき台**です。`[連絡先を入れる]` などの `[ ]` は公開前に書きかえてください。保存の中身を変えたら `privacy.html` の表も直します
- **確かめ方**：`npm test` の `tests/no-external.test.js` がソースとビルド結果を調べ、`npm run test:e2e` の `tests/e2e/safety.test.js` がひととおり遊んだときのネットワークのログで外へのリクエストが0件かを確かめます

## データの保存先

アカウントは作りません。最初にニックネームだけを決めてもらい、ニックネーム・記録・ランク・星・着せ替え・保護者メニューの設定は、すべて遊んでいる端末の中に保存します。外へは何も送りません。

- ブラウザでは localStorage、iPhone アプリの中では Preferences（iOS が勝手に消さないアプリ内の保存場所）
- 日別の学習記録（今日の学習レポートの元）は、日付・コース・問題数・正解数・スキル別の正答数と出題数だけ。名前は入れない。結果画面の「🗑 記録を消す」で、日別の記録とスキルごとの正解の記録を全部消せる（星・ランク・着せ替えは残る）
- ブラウザで遊んでいる場合、端末を変えたりブラウザのデータを消したりすると記録は消えます
- 名前メニューの「✏️ ニックネームを変える」で変えても、記録は残ります
- 前の版で名前とパスワードで登録した人の記録も、そのまま読めます（保存先の名前を変えていないため）

子ども（16歳未満）の個人情報を集めないため、Firebase などの外部サービスへの保存はやめました（2026年7月に成立した改正個人情報保護法では、16歳未満の個人情報を扱うには保護者の同意などが必要になります）。

## 調整しやすい数値

`src/config.js`（ドパマス＋は `src/plus/config.js`）の定数で、ゲームバランスを変えられます。

| 定数 | 意味 | 今の値 |
|---|---|---|
| `NORMAL_N` | 通常ステージの問題数 | 12 |
| `MISS3` / `MISS2` | ★3・★2になる、まちがいの回数（この回数まで） | 2 / 4 |
| `BOSS_HP` | 中ボス・大ボスのHP | 100 / 150 |
| `BASE_DMG` | ボスへの基本ダメージ | 8 |
| `LIMIT` | ワールドごとの制限時間（秒） | 12 / 10 / 9 / 9 / 10 |
| `QUICK` | スピードボーナスの秒数 | 3 |
| `WEAK` | 弱体化の回数 | 3 |
| `DAILY` | ごほうびゲージが満タンになるポイント | 50 |

## テスト

変更したあとに、動きと見た目が壊れていないかを自動で確かめます。

```
npm install
```

| コマンド | 内容 |
|---|---|
| `npm test` | 問題づくりのテスト（Vitest）。ドパマスは初級・中級・上級の全スキル × 全レベルで5万問ずつ（約435万問、30秒ほど）。落ちたときは、どの式で落ちたかが出る |
| `npm test -- plus` | ファイル名の一部を付けると、そのテストだけ動かす |
| `npm run test:e2e` | テスト用にビルドして、スマホサイズのブラウザで実際に遊ぶテスト（Playwright）。はじめての PC では先に `npx playwright install chromium` でブラウザを入れる。全部で10分ほど |
| `npm run test:e2e -- share` | ファイル名の一部を付けると、そのテストだけ動かす |
| `npm run shot` | 主な画面14枚の写真を `tests/shots/now` に撮る（先に `npm run test:e2e` でテスト用のビルドを作っておく） |
| `npm run compare` | `tests/shots/before` と `tests/shots/now` の写真を1ピクセル単位で比べる |

`PROBLEMS_N=2000 npm test` のように数を指定すると、ドパマスの問題数を減らして速く回せます（ドパマス＋は `PLUS_N`）。

見た目を変えない作業（コードの整理など）では、作業の前に撮った写真を `tests/shots/before` に置いておき、作業の後に `shot` → `compare` で「すべて同じ見た目」になることを確かめます。

| ファイル | 内容 |
|---|---|
| `tests/problems.test.js` | ドパマスの問題づくり。シードを固定して全スキル × 全レベル5万問ずつ作り、①別に作った小さな計算機で計算し直した値と答えが一致するか ②割り算は割り切れて0で割らないか ③スキル名どおりの問題か（答えがマイナス・同じ符号・片方がマイナス…）④数の大きさ（初級は1桁、中級は1桁中心、上級は2桁も）⑤マイナスの書き方がそろっているか ⑥弱体化しても答えが正しく式の形が同じか |
| `tests/plus-problems.test.js` | ドパマス＋の問題づくり。穴に答えを入れた式を数値で微分して元の関数にもどるか（定積分は数値積分の値と合うか）、弱体化 |
| `tests/stages.test.js` | 全ステージをゲームと同じ順で出題して重複がないか、後半ほど大きい数か、ヒントの場所 |
| `tests/steps.test.js` | 途中式。全スキル × 全レベルで作った問題（弱体化も）の、途中式の最後の値が答えと一致するか。ドパマスはどの段の計算も別の計算機で正しく、かっこの中 → 2乗 → 掛け算・割り算 → 足し算・引き算 の順か。ドパマス＋は最後が「□ = 答え」か |
| `tests/no-external.test.js` | 外と通信しないこと：ソースとビルド結果に外の URL・通信の関数（Service Worker の同じ場所のファイルの取得だけは例外）・計測や広告・外のフォントがない、Service Worker が外へのリクエストにさわらない、CSP が全ページに入っていて直書きの script・style がない、`_headers` の中身（CSP・nosniff・no-referrer・カメラ／マイク／位置情報なし）、OGP と X のカードの中身と画像の大きさ、保護者向けページがたたき台と書いてある |
| `tests/share.test.js` | 学習レポートの文面が「今日は◯◯で◯問、正解率◯％。最大◯コンボ！」の形だけで、記録に名前や端末の番号が入っていても文面には入らない（1万通り） |
| `tests/wording.test.js` | コード・画面・説明文に、出してはいけない言葉（`tests/banned-words.cjs`）がない |
| `tests/deploy.test.js` | ベースパス（`DM_BASE`）と公開ページの URL（`DM_SITE_URL`）を切りかえてビルドできる。まちがった形の指定は止める |
| `tests/learner.test.js` | スキルごとの正答率と難しさの決め方、日別の記録と今日の学習レポート |
| `tests/e2e/ios.test.js` | iPhone の Safari・ホーム画面に追加：音の準備とお知らせ、振動の代わりの動き、タッチ、dvh・safe-area、manifest |
| `tests/e2e/sizes.test.js` | 320×568〜PC の10サイズで、いちばん長い式・テンキー・マップがはみ出さず、文字の大きさが自動で決まる |
| `tests/e2e/account.test.js` | ニックネーム・保存先・前の版の記録・外へ何も送らないこと |
| `tests/e2e/stage.test.js` | 通常ステージ：入力、まちがえたときの解説（自動で閉じない・責めない・FEVER が終わるだけ）、制限時間、ヒント、弱体化、星と解放 |
| `tests/e2e/report.test.js` | 日別の学習記録（名前は入らない）、今日の学習レポート、記録を消す |
| `tests/e2e/boss.test.js` | ボス戦：ダメージ計算、セリフ、まちがえても GAME OVER にならない |
| `tests/e2e/screens.test.js` | 結果・記録・着せ替え・連続記録・ランク・学習レポートの文面・ステージ説明 |
| `tests/e2e/plus.test.js` | ドパマス＋を遊んでクリア・ヒント・弱体化・ボス |
| `tests/e2e/safety.test.js` | ひととおり遊んだときのネットワークのログで、外へのリクエストが0件。CSP が通信・外の画像・style 属性・直書きのスクリプトを止める。「保護者の方へ」のページ |
| `tests/e2e/pwa.test.js` | ホーム画面に追加：manifest とアイコンの大きさ、オフラインで遊べる、更新のお知らせ（押す・押さずに次の起動）、ステージの途中では出さない、iPhone の Safari の案内（1回だけ・Safari 以外は出さない）、Android のボタン |
| `tests/e2e/share.test.js` | 学習レポートを送る：結果画面とトップから、Web Share API → LINE、コピー。送る中身（題・文・リンク）に名前・保存してある中身・ブラウザの情報が入らない。名前を変えても中身は同じ |
| `tests/e2e/parent.test.js` | 保護者ゲート・目安時間・ひと休みの画面・演出をおさえる・フィーバーの背景が点滅しない |
| `tests/e2e/` のほか | 読み上げ・アプリの中（ニセの Capacitor） |

ブラウザで遊ぶテストは、テスト用のビルド（`DM_TEST=1`）だけで、ゲームの中の変数や関数をテストから直接さわれるようにしています（`vite.config.mjs`）。公開用のビルドには入りません。

## 公開（デプロイ）

ホスティングは **Cloudflare Pages**（無料枠）です。GitHub Actions がテストとビルドをして、通ったものだけを公開します。

| いつ | 何が動くか（`.github/workflows/`） |
|---|---|
| プルリクエストを出した・更新した | `ci.yml`：`npm test` と `npm run build`。落ちたらプルリクエストに ✗ が付く |
| `main` に取り込んだ | `deploy.yml`：もう一度テストとビルドをして、通ったら本番に公開 |
| 手で公開しなおしたい | GitHub の「Actions」→「Deploy」→「Run workflow」 |

`npm run test:e2e`（ブラウザで遊ぶテスト）は10分ほどかかるので、Actions では動かしていません。`develop` を `main` に取り込む前に手元で動かします（[CONTRIBUTING.md](CONTRIBUTING.md) の「公開する流れ」）。

### はじめに1回だけする設定（Cloudflare Pages）

1. [Cloudflare](https://dash.cloudflare.com/sign-up) に無料で登録する
2. Cloudflare の画面で **Workers & Pages → 作成（Create）→ Pages →「アセットをアップロード（Upload assets / Direct Upload）」** を選び、プロジェクト名を `dopa-math` にして作る（最初のアップロードは、空のままか、手元で `npm run build` した `dist` でよい）
   - 公開ページは `https://dopa-math.pages.dev/` になります。名前が使われていて別の名前にしたときは、下の 5. で `CF_PAGES_PROJECT` と `DM_SITE_URL` を入れます
   - 「Git に接続（Connect to Git）」は選びません（GitHub Actions から公開するため。両方にすると2回公開されます）
3. Cloudflare の **My Profile → API Tokens → Create Token →「Custom token」** で、権限を **Account → Cloudflare Pages → Edit** だけにしたトークンを作る。表示されたトークンを控える
4. Cloudflare の Workers & Pages の画面の右側にある **Account ID** を控える
5. GitHub のリポジトリの **Settings → Secrets and variables → Actions** で入れる

   | 種類 | 名前 | 中身 |
   |---|---|---|
   | Secrets | `CLOUDFLARE_API_TOKEN` | 3. のトークン |
   | Secrets | `CLOUDFLARE_ACCOUNT_ID` | 4. の Account ID |
   | Variables（なくてよい） | `CF_PAGES_PROJECT` | プロジェクト名（`dopa-math` 以外にしたとき） |
   | Variables（なくてよい） | `DM_SITE_URL` | 公開ページの URL（`https://dopa-math.pages.dev/` 以外になったとき。最後は `/`） |

6. GitHub の **Settings → Pages** で、今の GitHub Pages（`main` ブランチをそのまま配信）を止める（Source を「GitHub Actions」にして何も公開しない、または Unpublish）。そのままだと、ビルドしていない版（CSP・オフラインなし）が古い URL に残ります
7. （おすすめ）GitHub の **Settings → Branches** で `main` と `develop` に「Require status checks to pass」を付け、`テストとビルド` を選ぶ。テストが落ちたプルリクエストを取り込めなくなります
8. `main` に取り込む（または Actions から「Deploy」を動かす）と公開されます。公開ページを開いて、[docs/release-checklist.md](docs/release-checklist.md) を確かめます

### ヘッダー（`public/_headers`）

Cloudflare Pages が配信するときに付けます。`npm run build` で `dist/_headers` に入ります。

| ヘッダー | 中身 |
|---|---|
| `Content-Security-Policy` | `vite.config.mjs` の `CSP` と同じ（外と通信しない）。ヘッダーでしか効かない `frame-ancestors 'none'`（よそのページに埋め込ませない）を足す。`sw.js` だけは「同じ場所のファイルを取りに行く」ことだけを許す（Service Worker は `sw.js` に付いた CSP にしたがうため） |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()`（カメラ・マイク・位置情報を使わない） |
| `Cache-Control` | `sw.js`・manifest は毎回確かめる。`assets/` のファイルは長く持つ（名前に中身の番号が付いているため） |

### もどしたいとき

Cloudflare の画面で、プロジェクト → **Deployments** → 前の公開の「…」→ **Rollback to this deployment**。直したら、ふつうにプルリクエストで `main` に取り込みます。

### GitHub Pages で公開するとき

ベースパスと公開ページの URL を切りかえられます（`vite.config.mjs` の `BASE`・`SITE`）。ふだんのベースパスは相対パス（`./`）なので、`/dopa-math/` の下でもそのまま動きます。

1. GitHub の **Settings → Pages** で Source を「**GitHub Actions**」にする
2. **Settings → Secrets and variables → Actions → Variables** に入れる

   | 名前 | 中身 |
   |---|---|
   | `DEPLOY_TARGET` | `github-pages`（Cloudflare Pages は `cloudflare` か、なし。公開しないときは `none`） |
   | `DM_SITE_URL` | `https://pingchuanshouyou-dot.github.io/dopa-math/` |
   | `DM_BASE`（なくてよい） | `/dopa-math/`（決まった場所に置く形にしたいとき） |

3. `main` に取り込むと GitHub Pages に公開されます
- GitHub Pages ではヘッダーを付けられないので、`_headers` は使われず、HTML の `<meta>` の CSP だけが効きます（`frame-ancestors` などヘッダーだけのものは効きません）
- 手元で同じものを作るとき：`DM_SITE_URL=https://pingchuanshouyou-dot.github.io/dopa-math/ DM_BASE=/dopa-math/ npm run build`

## 独自ドメインを付ける（任意）

`https://math.example.jp/` のような自分のドメインで公開したいときの手順です。**記録（ニックネーム・星など）はドメインごとに別々に保存される**ので、子どもに使ってもらう前に決めておくのがおすすめです（後から変えると、前のドメインの記録は新しいドメインで見えません）。

1. ドメインを用意する（Cloudflare Registrar・お名前.com など）
2. Cloudflare の画面で、プロジェクト → **Custom domains → Set up a custom domain** → ドメイン（例：`math.example.jp`）を入れる
   - ドメインの DNS が Cloudflare にあるときは、自動で設定されます
   - ほかの会社の DNS のときは、表示されたとおり `CNAME`（`math` → `dopa-math.pages.dev`）をその会社の画面で足します
3. 状態が **Active** になるまで待つ（数分〜1日。https の証明書も自動で用意されます）
4. GitHub の Variables の `DM_SITE_URL` を `https://math.example.jp/` にして、Actions から「Deploy」を動かす（リンクのプレビュー画像と学習レポートのリンクが新しいドメインになります）
5. `public/privacy.html` などに URL を書いていたら直す。X や LINE にリンクを貼って、プレビューが出るか確かめる
6. （任意）`dopa-math.pages.dev` に来た人を新しいドメインへ移したいときは、Cloudflare の **Bulk Redirects** で `dopa-math.pages.dev` → `https://math.example.jp` を作る

## 開発のルール

ブランチの使い方やcommitメッセージの書き方は [CONTRIBUTING.md](CONTRIBUTING.md) にまとめています。

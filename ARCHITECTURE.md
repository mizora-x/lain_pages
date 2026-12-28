# アーキテクチャ

mizora.dev の構成、責務の境界、設計上の判断をまとめる。手順は [DEVELOPMENT.md](DEVELOPMENT.md) を参照。

## 方針

- **2ユニット構成を維持する。** 静的書き出しの Next.js（Cloudflare Pages）と、Hono / Drizzle / D1 / R2 の Worker（Cloudflare Workers）。Next.js の SSR 化（OpenNext など）はしない。
- **ページごとに世界観を分ける。** `/`（Linux デスクトップ）、`/diary`（コルクボード）、`/reading`（夜の書斎）、`/lab`（モニターだらけの部屋）は独立した作品として作り、共通テーマに統一しない。フォントも各ページが自分の root 要素で指定する。
- **管理画面は HTML フォーム中心の軽いものにする。** 個人用の運用ツールなので SPA 化しない。見た目は写真のベタ焼きと現像の受付票に揃え、`src/views/styles.ts` の部品（`.film` / `.frame`、`.slip` / `.cell`、選択を赤鉛筆の丸で示す `.circled`）だけで組む。
- **認証は Cloudflare Access に任せる。** 自前の認証基盤は持たない。
- **`main` は使っているものだけにする。** 実験ページや使わなくなった機能は `archive/experiments` ブランチに退避して `main` から消す。例外は `/lab` に並べると決めた過去のデザインだけで、一覧は `src/components/lab/works.ts` にある。

## 全体構成

```text
https://mizora.dev（Cloudflare Pages: 公開 UI はここだけ）
  ├── /          プロフィール（LinuxDesktop）
  ├── /lab       過去のデザイン（API は使わない）
  ├── /diary     写真日記 ─┐
  └── /reading   読書記録 ─┴─ fetch → https://api.mizora.dev/api/*
                                        GET /images/posts/*

https://api.mizora.dev（Cloudflare Worker "site-api"）
  ├── GET /               → https://mizora.dev/diary/ へ 302
  ├── GET /api/diary      DiaryEntry[]（shared/types/diary.ts）
  ├── GET /api/books      Book[]（shared/types/book.ts）
  ├── GET /images/:key    公開済み投稿の R2 画像（immutable キャッシュ）
  └── /admin/*            写真の投稿・削除、読書記録の編集（Access + Worker 内検証 + CSRF）
        ├── D1: posts, post_images, post_deletions, books
        └── R2: 縮小・EXIF 除去済みの写真
```

Worker が外に出す JSON は `shared/types/` で型を共有したエンドポイントだけにする。Worker 側の公開 HTML（旧 `/`, `/post/:id`）、生データの `/api/posts`、microCMS 中継の `/api/blog` は削除した。

## フロントエンド（`src/`）

- `output: "export"` で `out/` に静的書き出しする。`distDir` は指定しないので、dev・build とも中間生成物は `.next/` に入る。`scripts/check-export.mjs` が `out/` の資材パスと、中間生成物が混ざっていないことを検査する。
- 写真日記と読書記録はビルドを介さず、ブラウザから Worker API を取得する（管理画面で追加した内容がすぐ反映される）。
- API のベース URL は `NEXT_PUBLIC_DIARY_API`（既定 `https://api.mizora.dev`）。
- 共有時の表示（OGP / Twitter カード）は `src/lib/metadata.ts` の `pageMetadata()` で各ページに付ける。クライアントコンポーネントのページは `layout.tsx` から export する。画像は各ルートの `opengraph-image.jpg`（1200×630 の静的ファイル）。生成元は `scripts/ogp/template.html` で、ビルド時の動的生成はしない。
- 存在しない URL には `src/app/not-found.tsx` から書き出した `out/404.html` を Cloudflare Pages が 404 で返す。見た目は `/` のデスクトップの部品を使う。
- 静的資材はルート相対パス（`/assets/...`, `/music/...`）で参照する。GitHub Pages 用のサブパス設定は廃止した。

## Worker（`workers/site-api/`）

設定は `cloudflare.config.ts`（Cloudflare `cf` CLI の形式）、ビルドは Vite（`@cloudflare/vite-plugin`）。

```text
src/
├── index.ts          ルートの登録
├── access.ts         Cloudflare Access JWT の検証
├── cors.ts           /api の CORS 許可リスト（mizora.dev, localhost:3000/3001）
├── routes/           HTTP の入出力（api.ts, public.ts, admin/）
├── services/         投稿の作成・削除（R2 と D1 をまたぐ処理）
├── data/             D1 の読み書き
├── inputs/           管理フォームから保存用データへの変換
├── serializers/      DB の行から公開 API 形式への変換
├── views/            管理画面の HTML（表示は取得済みデータだけを受け取り、D1/R2 に触れない）
└── browser/          管理画面で動くブラウザ用コード（型は DOM 用の tsconfig.json で検査）
```

処理の流れは、公開 API が `routes → data → serializers`、管理画面が `routes/admin → services / data → views`。

### 写真の保存と削除

- **作成**（`services/create-post.ts`）: 投稿を `pending` で作り、R2 に書く前に保存予定キーを `upload_keys` に記録する。全画像を保存し終えたら `published` にする。公開 API と画像配信は `published` だけを見る。失敗時は、キーの記録と投稿行の削除を D1 の同一 batch で行ってから R2 を消す。
- **二重送信**: 新規投稿フォームを開くたびに `submission_key` を発行し、`posts` の一意制約で同じフォームからの投稿を1件に限る。公開後もキーを残し、同じ内容の再送には既存の投稿 ID を返す。保存中の再送と、保存後に内容（文字・日付・撮影日時・画像の名前とサイズ）を変えた再送は 409 にする。失敗して取り消された投稿はキーごと消えるので、そのまま再送できる。
- **削除**（`services/delete-post.ts`）: 画像キーを `post_deletions` に記録し、同じトランザクションで投稿行を消してから R2 を消す。R2 の削除が終わるまで記録を残すので、途中で失敗しても管理画面から再試行できる。
- 中断した投稿は管理画面の「保存中・未完了の投稿」から削除できる。
- 画像は管理画面のブラウザ側で 2048px の JPEG に縮小する。このとき EXIF（GPS を含む）は消える。撮影日時は縮小前に `exifr` で取り出して `taken_at` として送る。
- この処理は `src/browser/upload.ts` にある。`import script from "../browser/upload.ts?browser"` と書くと、`vite.config.mts` の `browserScript()` が npm の `exifr` ごとブラウザ用にまとめて文字列で返し、`/admin/new` の HTML に埋め込む。別ファイルとして配信しないので、ページと同じ Access 保護の内側に収まる。

### 本の登録

`/admin/books/new` は、保存前のフォームを次のどちらかで埋める。どちらも `GET` で、保存は送信したときだけ。

- `?q=`: ISBN、Amazon の URL、Amazon アプリの共有文。`src/services/lookup-book.ts` が短縮 URL を ASIN に直し、書誌を openBD、表紙を Amazon の画像ホストから取る。Amazon の商品ページは読まないので、openBD にない Kindle 版と洋書は表紙と URL だけが入る。
- 各項目のクエリ: ブックマークレット（`src/browser/bookmarklet.ts`）が、開いている Amazon の商品ページから読んで渡す。Amazon がページの構造を変えたらここを直す。

表紙のホスト `m.media-amazon.com` と `cover.openbd.jp` は CORS を許可しているので、`/reading` の書斎でもそのまま使える。

### 管理画面の保護

`/admin*` は Cloudflare Access に加え、Worker の `access.ts` が `Cf-Access-Jwt-Assertion` を JWKS で再検証する。チームドメインや AUD が未設定なら拒否する（fail-closed）。Access の設定漏れやドメイン移行があっても管理画面は開かない。状態を変える要求には Hono の `csrf()` で同一オリジンを要求する。

## 未対応の課題

優先度の高い順。

1. **中断した写真投稿の自動回復と、削除との排他。** 中断した投稿の自動回復と、アップロード中の削除との排他は未実装。中断した投稿が `pending` で残っている間は同じフォームからの再送も 409 になるので、管理画面から手動で削除してから再送する。
2. **API 取得の共通化。** `/diary` と `/reading` がそれぞれ fetch している。ベース URL・エラー処理・最低限のレスポンス検証を共通化し、環境変数名を実態に合わせて `NEXT_PUBLIC_SITE_API` にする。開発時のデータ源も、`/diary` だけモックという非対称をやめ、明示的なフラグで切り替える。
3. **写真のページング。** `/api/diary` は最新 50 件まで。`posted_on` + `id` のカーソルで過去分を辿れるようにする。
4. **Worker の依存管理。** `workers/site-api` は `bun.lockb` で Dependabot の対象外。テキスト形式の `bun.lock` に揃えて Dependabot に追加する（またはルートの workspace に統合する）。
5. **CI を必須チェックにする。** GitHub の ruleset で `main` へのマージ条件にする。

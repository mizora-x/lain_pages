# 開発・運用手順

## 環境

- Bun 1.4.2（`bun.lock` はテキスト形式で、1.2 系では読めない）
- Node.js 22.23 以上（Worker の `cf` CLI の要件）

Bun を更新するときは、CI（`.github/workflows/ci.yml`）と、Cloudflare Pages・Workers Builds の環境変数 `BUN_VERSION` を必ず揃える。ローカルの `bun` が別バージョンなら `npx bun@1.4.2 install` で代用できる。古い Bun で `bun install` すると `bun.lockb` が生成されるので、コミットしない。

Dependabot はルートと `workers/site-api` の両方の `bun.lock` を見て、メジャー更新も含めて毎月 PR を出す。

```sh
bun install --frozen-lockfile
(cd workers/site-api && bun install --frozen-lockfile)
```

## 手元のチェック

```sh
bun run check          # Biome（フロント・共有型・スクリプト・Worker）
bun run typecheck      # フロントの型
bun run check:worker   # Worker 本体とテストの型 + Vitest
bun run build          # 静的書き出し → out/
bun run check:export   # out/ の資材パス・OGP・404.html と、Next の中間生成物が混ざっていないことを確認
bun run format         # 整形（生成された Worker 型定義と CSS は対象外）
```

### OGP 画像の更新

`src/app/**/opengraph-image.jpg` は `scripts/ogp/template.html` を 1200×630 で撮った静的画像。変更するときはリポジトリのルートを `python3 -m http.server 8123` で配信し、`http://localhost:8123/scripts/ogp/template.html?page=home`（`reading` / `diary`）を 1200×630・等倍で開いて JPEG で保存する。代替テキストは隣の `opengraph-image.alt.txt`（末尾に改行を入れない）。

ビルド中の Google Fonts 取得は時々タイムアウトする。`scripts/build-network.mjs` がホストごとの同時接続数を絞っているが、それでも失敗したら再実行する。

## CI とデプロイ

`ci.yml` は `main` への push と全 PR で次を実行する。秘密情報は不要。

- Code and types: `bun run check` と `bun run typecheck`
- Build（PR のみ）: `bun run build && bun run check:export`
- Worker types and tests: Worker の型チェックと Vitest

デプロイは CI と独立していて、Cloudflare Pages（フロント）と Workers Builds（Worker `site-api`）が GitHub 連携で `main` への push ごとに自動実行する。`workers/site-api` の `bun run deploy`（`cf deploy`）は緊急用で、事前に `cf auth login` が必要（wrangler のログインは引き継がれない）。

Workers Builds の設定（Cloudflare ダッシュボード → Workers → `site-api` → Settings → Builds）。cf 移行後の初回ビルドで動作を確認する（Workers Builds 側の cf 対応・認証情報・Node のバージョンはドキュメントで未確認）:

| 項目 | 値 |
| --- | --- |
| Root directory | `workers/site-api` |
| Build command | なし |
| Deploy command | `npx cf deploy`（ビルドも行う） |
| Preview command（`main` 以外のブランチ） | `npx cf workers versions create --dry-run`（ビルドと設定の検査だけで、アップロードしない） |
| 環境変数 | `NODE_VERSION=22`（22.23 以上になること）、`BUN_VERSION=1.4.2` |

`wrangler.jsonc` はもうないので、Deploy command が `npx wrangler deploy` のままだと「The detected framework ("Hono") cannot be automatically configured」で止まり、本番は前のバージョンのまま残る。認証エラーになる場合は `cloudflare.config.ts` に `accountId` を足すか、ビルドの環境変数に `CLOUDFLARE_ACCOUNT_ID` を設定する。CI の成功をマージ条件にするには GitHub の ruleset で必須チェックに指定する（未設定）。

Preview command は Settings → Builds の「プレビューのベース」にあり、新しいブランチの初回 push 時にブランチごとの設定へコピーされる。既存ブランチの分は、画面上部でブランチを選んで個別に変える。既定の `npx wrangler preview` は、このリポジトリでは「Unknown argument: preview」で失敗する。`--dry-run` を外すと Worker 名の照合で止まる。`npx cf previews deploy` なら実際のプレビューを作れるが、今の `cloudflare.config.ts` では本番の D1/R2 につながるので、使う前に `isPreview` で接続先を分ける。

## Worker のローカル開発

`workers/site-api` で作業する。

```sh
cp .dev.vars.example .dev.vars   # DEV_BYPASS_ACCESS=true が入っている
bun run db:migrate:local
bun run dev                       # http://localhost:8787
```

Worker の操作には Cloudflare の `cf` CLI（Worker の devDependency）を使う。ビルドは Vite（`@cloudflare/vite-plugin` v2）で、wrangler は使わない。設定は `cloudflare.config.ts` の1か所にある。

`cf dev` は Cloudflare Access を通らないので、`DEV_BYPASS_ACCESS=true` がないと `/admin` は 403 になる。`cloudflare.config.ts` はこの値を development モードのときだけ secret として宣言するので、`cf build` / `cf deploy` の成果物には入らない。本番の secret にも入れてはいけない。

型は `bun run cf-typegen`（`cf workers types`）で `.cloudflare/types/` に生成する（gitignore 済み）。`bun run typecheck` が毎回作り直すので、手で実行する必要はほぼない。

`vitest-pool-workers` は `cloudflare.config.ts` を読めないため、`vitest.config.mts` が互換日付・フラグ・エントリを `cloudflare.config.ts` から import し、D1/R2 バインディングは名前で宣言している。バインディングを増やしたら両方に足す。

ローカルの D1/R2 の状態は `.cloudflare/state/` にある（wrangler 時代の `.wrangler/` は使われない）。

フロントの `/diary` は開発時に `src/data/diary.ts` のモックを使い、`/reading` は開発時も `NEXT_PUBLIC_DIARY_API`（既定 `https://api.mizora.dev`）を読む。

## D1 マイグレーション

DB 構造は `workers/site-api/migrations/*.sql` が正で、`src/schema.ts`（Drizzle）はそれに合わせる。変更時は SQL・Drizzle 定義・制約テストを同じ変更に含める。適用済みの migration は書き換えず、追加で直す。

| ファイル | 内容 |
| --- | --- |
| `0000_create_posts.sql` | 写真テーブル・外部キー・インデックス |
| `0001_add_books.sql` | 読書テーブル |
| `0002_seed_books.sql` / `0003_set_cover_urls.sql` | 過去の読書データ移入（履歴として保持） |
| `0004_add_face_out.sql` / `0007_drop_face_out.sql` | 未使用列の追加と削除 |
| `0005_add_post_deletions.sql` | 削除中の画像キーを保持する記録 |
| `0006_add_post_upload_state.sql` | 公開状態・アップロード識別子・保存予定キー |
| `0008_add_post_submission.sql` | 二重送信を防ぐ投稿キーと内容の照合値 |

テストは `vitest.config.mts` の `readD1Migrations()` と `test/setup.ts` の `applyD1Migrations()` で同じ SQL を適用し、データだけ空にしてから各テストが投入する。検証データは migration に入れず、`seed-dev.sql`（写真用、R2 オブジェクトは別途必要）などに分ける。

ローカル DB を作り直す（保存データを捨ててよい場合だけ）:

```sh
bun run db:reset:local
bun run db:migrate:local
bun run db:seed:local   # 任意。写真の検証データ（画像は別途ローカル R2 に必要）
```

`cf` の D1 コマンドはデータベース名ではなく ID（`cloudflare.config.ts` の `DB`）を取る。SQL ファイルを流すオプションはないので、`--sql="$(cat file.sql)"` で渡す（`--sql "..."` だと先頭の `--` コメントがオプション扱いになる）。

### 既存 DB に適用するとき

過去の SQL は wrangler の `d1 execute --file=...` で手動適用していたため、実際には適用済みでも `d1_migrations` に履歴がない場合がある。一括適用の前に次を読み取りで照合する。

1. `sqlite_master`、`PRAGMA table_info` / `foreign_key_list` / `index_list` で実構造を確認する
2. `d1_migrations` の有無と記録を確認する
3. 0002/0003 のデータ投入済みかを確認する
4. 実構造と履歴を突き合わせ、履歴の登録や未適用 SQL の実行手順を個別に決める

履歴のない DB に一括適用すると、読書データの重複・表紙 URL の上書き・列追加エラーが起き得る。現行コードには 0005・0006・0008 が必要。0008 は列と一意インデックスの追加だけで、適用前のコードもそのまま動くため、コードのデプロイより先に適用する。

## 管理画面の Cloudflare Access

`api.mizora.dev/admin*` は Cloudflare Zero Trust の Access Application（Self-hosted）で保護し、Worker 側（`src/access.ts`）でも同じ JWT を再検証する。`workers_dev` と `preview_urls` は無効なので、公開ホストは `api.mizora.dev` だけ。

Access Application の設定:

| 項目 | 値 |
| --- | --- |
| Application domain | `api.mizora.dev`、path `admin*` |
| Policy | Allow / Include: Emails = `<自分のメールアドレス>` |
| Identity provider | One-time PIN（既定） |

Worker 側の検証（`/admin*` の全リクエスト）:

1. `DEV_BYPASS_ACCESS === "true"` ならスキップ（ローカル専用）
2. `ACCESS_TEAM_DOMAIN` か `ACCESS_AUD` が未設定なら 403
3. `Cf-Access-Jwt-Assertion` を `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` の公開鍵で RS256 検証し、`iss` と `aud` を確認。失敗なら 403
4. POST/DELETE は Hono の `csrf()` で同一オリジンのみ許可

`ACCESS_TEAM_DOMAIN` と `ACCESS_AUD` は公開値（ログインのリダイレクト URL にも出る）なので `cloudflare.config.ts` の `env` に `bindings.text()` で置いている。Access Application を作り直すと AUD が変わるので、ダッシュボードの Application → Overview →「Application Audience (AUD) Tag」に合わせて更新する。

| 症状 | 原因 |
| --- | --- |
| 本番で Access ログイン後も `/admin` が 403 | `ACCESS_AUD` / `ACCESS_TEAM_DOMAIN` が Application と一致していない |
| ローカルで `/admin` が 403 | `.dev.vars` に `DEV_BYPASS_ACCESS=true` がない |
| ログインなしで `/admin` が開く | Access の path 設定ミス（Worker 側で 403 になるはずなので、それも出ないならデプロイを確認） |

確認: `curl -sI https://api.mizora.dev/admin` が `*.cloudflareaccess.com` へのリダイレクトを返すこと。

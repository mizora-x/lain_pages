# mizora.dev アーキテクチャ指針（あるべき姿）

本ドキュメントは、`lain_pages`（`mizora.dev`）の全体設計を見直し、個人サイトとして過剰な複雑化を避けつつ、長期的に保守・拡張しやすい「あるべき姿（Target Architecture）」を定義した設計指針である。

---

## 1. 基本原則（維持するもの・やらないこと）

現在の技術選定の大枠は個人サイトの規模・運用コストに対して適切であり、**全面的な作り直しは行わない**。

- **維持する前提**
  - **2ユニット構成**: 静的エクスポートした Next.js（Cloudflare Pages）＋ Hono / Drizzle / D1 / R2 による軽量 API・管理画面（Cloudflare Workers）
  - **ページごとの固有の世界観**: `/`（Linux デスクトップ）、`/diary`（コルクボード）、`/reading`（本棚）、`/blog`（紙のジャーナル）、`/tropical` 等はそれぞれ独立した作品であり、全ページ共通のUIテーマ・デザインシステムへの統一は行わない
  - **HTML フォーム中心の軽量な管理画面**: `/admin` は個人専用の運用ツールであり、React SPA 化はしない
- **やらないこと（過剰設計の回避）**
  - Next.js の SSR ランタイム化（OpenNext 等への移行）
  - 認証基盤の自前実装（Cloudflare Access を引き続き主軸とする）
  - 少量の個人データに対する全文検索エンジンや複雑なキャッシュ無効化基盤の導入

---

## 2. システム全体構成と責務境界

従来別プロジェクトだった `photo-diary` の名残や試験実装により、現在フロントエンドと Worker の間で公開画面・API が一部重複している。責務を以下のとおり明確に分離する。

```text
[閲覧者]
   │
   ├── https://mizora.dev (Cloudflare Pages: 唯一の公開フロントエンド)
   │     ├── /                プロフィール・総合案内 (LinuxDesktop)
   │     ├── /diary           写真日記 UI ──────────┐
   │     ├── /reading         読書記録 UI ──────────┼── GET /api/diary, /api/books
   │     ├── /blog            静的生成ブログ        │   GET /images/posts/*
   │     └── /text-delta 等   ミニアプリ・実験作品   │
   │                                                ▼
   └── https://api.mizora.dev (Cloudflare Worker: データ配信・画像配信・管理専用)
         ├── /api/*           フロント向け公開 JSON API（CORS 制限付き）
         ├── /images/posts/*  公開済み投稿の R2 画像配信（Immutable Cache）
         └── /admin/*         管理画面・更新処理（Cloudflare Access + Worker 内検証）
                                ├── D1 (SQLite: posts, post_images, post_deletions, books)
                                └── R2 (Object Storage: リサイズ・EXIF除去済み写真)
```

### Worker (`workers/site-api`) の責務純化
- **公開 HTML の一本化**: Worker 側に残っている旧公開画面（`GET /`, `GET /post/:id`）は廃止または `https://mizora.dev/diary` へのリダイレクトとし、公開 UI を `mizora.dev` に統一する。投稿作成時の戻り先 URL も管理画面または公開フロント基準に揃える。
- **生データ API の廃止**: フロントエンドから利用されていない `GET /api/posts`（DB 構造に近い生 JSON）は廃止し、外部公開する JSON は `shared/types/` で契約されたシリアライズ済みエンドポイント（`GET /api/diary`, `GET /api/books`）に限定する。

---

## 3. コンテンツ領域別のデータフロー設計

現在、3つのコンテンツ領域（写真日記・読書記録・ブログ）でデータの持ち方と取得経路がばらついている。性質に応じて **「D1/R2 動的配信」** と **「純粋なビルド時静的生成」** の2パターンに整理する。

### 3.1 写真日記 (`/diary`)・読書記録 (`/reading`) — D1/R2 動的配信
日常的に管理画面から追加・更新するため、ビルドを介さず Worker API からクライアント取得する構成を正規とする。

- **API クライアントと境界検証の共通化**:
  - 環境変数名を `NEXT_PUBLIC_DIARY_API` から実態に合う `NEXT_PUBLIC_SITE_API` へ統一する。
  - ベース URL 解決・HTTP エラー処理・タイムアウト・`AbortController`・レスポンスの最小限のランタイム型検証（配列・必須キー確認）を `src/lib/site-api.ts` に集約し、`/diary` と `/reading` で同じ取得基盤を使う。
- **開発時データソースの一貫化**:
  - 現状 `/diary` だけが `NODE_ENV === "development"` で無条件にモックを返し、`/reading` は開発時も本番 API を叩く非対称な構造になっている。
  - `NEXT_PUBLIC_SITE_API` の向き先（ローカル `wrangler dev` の `http://localhost:8787` または本番読み取り）を基本とし、モック利用時は明示的なフラグ（例: `NEXT_PUBLIC_USE_MOCK=true`）で両画面とも切り替わる設計にする。
- **データ件数増加への備え**:
  - 写真は `posted_on` + `id` によるカーソルページング API を持たせ、51件目以降の過去ログも辿れるようにする。読書記録は数百〜数千件規模までは一括取得＋クライアント絞り込みで十分機能するため、実測で問題が出るまでサーバー検索化しない。

### 3.2 ブログ (`/blog`) — 単一データソース・単一フォーマットへの一本化
現状のブログは以下の構造的問題を抱えている：
1. Next.js ビルド時の SDK 取得（`src/lib/microcms.ts`）と Worker の中継 API（`workers/site-api/src/routes/blog.ts`）が並立し、後者は未利用のまま両環境にシークレット管理を要求している。
2. `src/data/blog-posts.ts` が microCMS リッチエディタの HTML タグを正規表現（`/<[^>]+>/g`）で除去してから `marked` に渡しており、リンク・画像・インライン HTML タグ表記・引用記号のエスケープ等が破損しやすい。

**あるべき姿（以下のいずれか一方に統一し、中間状態を解消する）**:
- **案A（推奨：リポジトリ内 Markdown 管理）**:
  - 記事原稿をリポジトリ内の `content/blog/*.md`（frontmatter + Markdown）で管理し、ビルド時に静的生成する。
  - `microCMS` SDK・環境変数・Worker の `/api/blog` ルートをすべて撤去でき、外部サービス障害やビルド時通信エラーの影響を受けない最もシンプルな構成になる。
- **案B（microCMS 継続時）**:
  - microCMS 側の本文フィールドを「テキストエリア（生 Markdown）」に変更して HTML 剥がし処理を撤去するか、リッチエディタ HTML をそのままサニタイズ描画する方式のどちらかに統一する。
  - 公開記事は Next.js ビルド時取得 + Cloudflare Pages Deploy Hook に一本化し、下書きプレビュー画面を実装しない限り Worker 側の `/api/blog`（および Worker 側の microCMS シークレット）は削除する。

---

## 4. フロントエンド設計（ビルド境界・情報設計・フォント）

### 4.1 ビルド中間生成物と静的出力ディレクトリの分離【対応済み】
- **元の課題**: `next.config.mjs` で `output: "export"` と `distDir: "out"` が同時指定されていた。`next build` は export 時に `distDir` を出力先として扱い中間生成物を `.next/` に置くため、本番配信物は汚れていなかった。一方 `next dev` は `distDir` をそのまま使うため、ローカルの `out/` に `server/`, `cache/`, `trace`, `types/` などが書き込まれ、`tsconfig.json` も `out/types` を拾っていた。
- **対応**:
  - `next.config.mjs` から `distDir: "out"` を削除（dev・build とも中間生成物は `.next/`、`out/` は静的 export 専用）。
  - `tsconfig.json` の `include` から `out/types/**/*.ts` を削除。
  - `scripts/check-export.mjs` が `out/` に Next の内部生成物が無いことも検査する。
- **残り**:
  - 廃止済みの GitHub Pages サブパス用環境変数 `NEXT_PUBLIC_BASE_PATH` の参照をコードベースから撤去し、静的アセットは `/assets/...` のルート相対パスに統一する。

### 4.2 情報設計（IA）とナビゲーションの一元化
- **現状の課題**: ホーム画面が `LinuxDesktop` に移行した際、`/blog`・`/text-delta`・`/fragments`・`/void`・`/tropical` へのリンクがトップページから失われ、URL 直打ちでしか到達できない孤立ページになっている。また、`LinuxDesktop.tsx` 内でメニュー・デスクトップアイコン・ドックの3箇所にリンク定義が重複している。
- **あるべき姿**:
  - サイト内の全ルートを **「主要コンテンツ（プロフィール・読書記録・写真日記・ブログ）」** と **「実験室 / ミニアプリ（`/text-delta`, `/fragments`, `/void`, `/tropical`）」** の2階層として位置付ける。
  - ナビゲーション項目を単一の定数定義にまとめ、`LinuxDesktop` のメニュー・アイコン・ドック（あるいはデスクトップ上の「実験室」フォルダ／端末の `ls` コマンド等）から全公開ページへ意図どおり回遊できるようにする。

### 4.3 フォント・メタデータ・コンポーネント責務
- **フォントのスコープ分離**:
  - 現在ルート `src/app/layout.tsx` で7書体（うち Google Fonts 4種）を一括読み込みしているが、`/diary` 専用や `/tropical` 専用の書体は各ルートセグメントの `layout.tsx` へ移す。これにより不要なフォント定義の配信とビルド時の Google Fonts 同時接続負荷を抑える。
- **HTML 言語属性と基本メタデータ**:
  - ルート `<html lang="ja">` を標準とし（英語主体のページがあれば要素単位で `lang="en"`）、サイト共通の `metadataBase`・OGP・カスタム `not-found.tsx` をルートで整える。
- **大きくなった単一ファイルコンポーネントの分割基準**:
  - 見た目や世界観は分離したまま、1ファイルに複数の関心事が同居している箇所（`LinuxDesktop.tsx` のドラッグ制御・端末コマンド・UI、`Microscope.tsx` のシミュレーションモデルと p5 描画ループ、`text-delta/page.tsx` の LCS 差分計算と画面表示、圧縮された `tropical.css` / `desktop.css`）は、「純粋ロジック」「フック」「描画コンポーネント」の単位で分割・整形する。
  - モーダル UI（`PhotoLightbox` と `BookDrawer`）はデザインを共通化せず、`<dialog>` の `showModal()`・Escape 閉鎖・背景スクロール抑止・フォーカス復元の振る舞いだけを揃える。

---

## 5. バックエンド・セキュリティ設計（Defense in Depth）

`workers/site-api` のレイヤ構造（`routes → services / inputs → data → serializers / views`）および、写真の二段階公開（`publication_state`）＋削除ログ（`post_deletions`）による障害回復設計はすでに堅牢であるため、この構造を基準として維持する。その上で以下の境界防御を補う。

### 5.1 管理画面（`/admin*`）の多層防御（Fail-Closed 化）【対応済み】
- 実装: `workers/site-api/src/access.ts`（Access JWT 検証）と `src/routes/admin/index.ts` の `csrf()`。運用手順は `workers/site-api/ACCESS.md`。CSRF は固定オリジンではなくリクエストと同一オリジン判定（`wrangler dev` とテストでも動くため）。
- **元の課題**: `wrangler.jsonc` で `workers_dev: false` とし Cloudflare Access で `/admin*` を保護しているが、Worker コード内には認証・オリジン検証が存在しない。Worker 名の変更やドメイン移行時の Access 設定漏れ・パス指定ミスが起きた場合、即座に無認証で書き込み可能になる（Fail-Open）。また、フォーム POST エンドポイントに CSRF（Origin）検証がない。
- **あるべき姿**:
  - **Access JWT 検証ミドルウェア**: `/admin/*` ルートに対し、`Cf-Access-Jwt-Assertion` ヘッダを Cloudflare Access の公開鍵（JWKS）で検証する薄いミドルウェアを挟む。ローカル開発（`wrangler dev`）時のみ `.dev.vars` の明示的フラグ（例: `DEV_BYPASS_ACCESS=true`）がある場合に限りバイパスする（未設定の本番環境では必ず拒否される Fail-Closed 設計）。
  - **CSRF 保護**: `/admin/*` の状態変更リクエスト（`POST` / `DELETE`）に Hono 標準の `csrf({ origin: "https://api.mizora.dev" })` を適用する。

### 5.2 管理画面クライアントスクリプトの型安全化
- `workers/site-api/src/views/upload-script.ts` にテンプレート文字列として埋め込まれているブラウザ用コード（EXIF 抽出・Canvas リサイズ・アップロード進捗）は、通常の TypeScript ファイルとして記述・バンドル（または静的配信）し、Biome と `tsc`、および日時変換の単体テスト対象に含める。外部 CDN（`esm.sh`）への動的依存もビルド時バンドルへ置き換えて供給網リスクを減らす。

---

## 6. リポジトリ運用・CI/CD・ドキュメント体系

### 6.1 パッケージ・ロックファイル管理の統一
- **現状の課題**: ルートはテキスト形式 `bun.lock` ＋ Dependabot 管理だが、`workers/site-api` はバイナリ形式 `bun.lockb` の別管理で Dependabot の更新対象からも外れている。また、削除済み機能の依存（`simple-icons` 等）が残っている。
- **あるべき姿**:
  - ルートの Bun Workspaces（`workspaces: ["workers/site-api"]`）へ統合して単一の `bun.lock` で依存を一元管理するか、独立管理を維持する場合も双方をテキスト形式 `bun.lock` に揃えて `.github/dependabot.yml` に `/workers/site-api` を追加する。
  - 未使用の依存パッケージは定期的に除去する。

### 6.2 CI / デプロイと DB マイグレーション運用
- **ブランチ保護とビルド検証**: GitHub Ruleset で CI（Lint / 型検査 / フロント静的ビルド検証 / Worker テスト）の成功を `main` マージ条件として必須化する。
- **Worker リソース名の確定**: ドキュメント間で揺れている Worker 名（`photo-diary` / `site-api` / `mizora-api`）の方針を確定させる（既存リソースの安定運用を優先するなら無理な改名は行わず、`wrangler.jsonc` と Cloudflare 実環境の名称・ルーティングを一致させる）。
- **マイグレーション原則の維持**: スキーマ変更は `workers/site-api/migrations/*.sql` を唯一の正（Single Source of Truth）とし、初期データやテストデータはマイグレーションに含めず `seed` / `fixtures` に分離する。本番デプロイ時は `d1_migrations` の適用状態を事前確認する。

### 6.3 ドキュメントの統廃合（陳腐化の防止）
現在リポジトリ内に9つの Markdown 文書が存在し、旧構成の記述や完了済み作業ログ、個人情報（`ACCESS.md` 内のメールアドレス直書き等）が混在・矛盾している。文書は以下の **4ファイル** に役割を集約し、時点記録や完了済みメモは削除または履歴へ退避する。

| ファイル | 役割（Single Source of Truth） | 整理方針 |
|---|---|---|
| `README.md` | プロジェクト概要・公開ページ一覧・ディレクトリ構成・最小起動手順 | 日本語に一本化し現行構成へ更新（旧 `README.ja.md` は統合して削除） |
| `ARCHITECTURE.md` | システム境界・データフロー・設計原則（本ドキュメント） | 設計判断の基準として維持 |
| `DEVELOPMENT.md` | 環境構築・検証コマンド・CI・D1 マイグレーション・Access 設定手順 | `workers/site-api/DATABASE.md`・`ACCESS.md`（個人メール等は伏せる）の恒久手順を統合し、日付別の作業ログは除外 |
| `CLAUDE.md` | AI エージェント向けの簡潔なコマンド・規約インデックス | 重複する詳細説明を削り、上記ドキュメントへの参照を中心に保つ |

> **整理・アーカイブ対象**: `REACT_REVIEW.md`（対応完了済みの過去ログ）、`ROADMAP.md`（旧トップ前提の計画）、`docs/blog-microcms.md`（現行実装と乖離した中断メモ）、および完了後の `REFACTORING.md`。

---

## 7. 段階的な移行ロードマップ（推奨順序）

一度にすべてを変更せず、壊れやすい境界・リスクの高い箇所から小さな PR 単位で進める。

1. **ビルド・セキュリティの足回り修正（最優先・小規模）**
   - ~~`next.config.mjs` の `distDir: "out"` 削除と `tsconfig.json` 整理~~（対応済み）
   - ~~`/admin/*` への CSRF ミドルウェア＋ Access JWT 検証（ローカル開発バイパス付き）の導入~~（対応済み）
   - `ACCESS.md` 等の個人メールアドレス記述のマスク・不要依存（`simple-icons` 等）の削除
2. **公開面・データ経路の整理**
   - ブログの方針決定（リポジトリ内 Markdown 化 または microCMS テキストエリア統一）と未利用経路の撤去
   - Worker 旧公開ルート（`/`, `/post/:id`, `/api/posts`）の整理
   - `NEXT_PUBLIC_SITE_API` への統一とフロント共通 API クライアント・開発時データ切替の整備
3. **フロントエンド体験・保守性の改善**
   - `LinuxDesktop` のナビゲーション一元化と孤立ページへの導線設計
   - フォント定義のセグメント別 `layout.tsx` への分離、`<html lang="ja">`・OGP・404 整備
   - CSS 整形と肥大化したコンポーネント（`LinuxDesktop`, `Microscope`, `text-delta`）の責務分割
4. **リポジトリ・文書の仕上げ**
   - Bun ロックファイル / Dependabot 構成の統一（`workers/site-api` を含む）
   - 上記4ファイル構成へのドキュメント統廃合

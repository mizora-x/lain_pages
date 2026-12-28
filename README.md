# mizora.dev

個人サイト [mizora.dev](https://mizora.dev) のリポジトリ。Next.js の静的サイトと、写真日記・読書記録のデータと管理画面を受け持つ Cloudflare Worker の2つで構成する。

## 公開ページ

| パス | 内容 |
| --- | --- |
| `/` | Linux デスクトップ風のプロフィール（雨音つき） |
| `/diary` | 写真日記（コルクボード風） |
| `/reading` | 読書記録（three.js の夜の書斎。一覧表示もある） |
| `/lab` | ラボ（モニターだらけの部屋に過去のデザインを並べる） |
| `/lab/tropical`・`/lab/void`・`/lab/letters`・`/lab/text-delta`・`/lab/daybreak`・`/lab/thaw` | ラボに置いた過去のデザイン |

以前あった `/blog` と `/fragments/001`（顕微鏡）は `archive/experiments` ブランチに退避している。`/lab` に置いたデザインの元の形もそこにある。戻すときは次のようにファイル単位で取り出す。

```sh
git checkout archive/experiments -- "src/app/(with-rain)" src/components/miniapps
```

依存パッケージも一緒に戻す必要がある。

## 構成

```text
.
├── src/                 # Next.js 15（App Router, output: "export"）→ Cloudflare Pages
│   ├── app/             # /, /diary, /reading, /lab
│   ├── components/      # desktop / diary / reading / lab / three / background / ui
│   └── data/            # 開発用モックデータ
├── shared/types/        # フロントと Worker で共有する API の型
├── public/              # 画像・音声
├── scripts/             # ビルドと静的出力の検査
└── workers/site-api/    # Hono + Drizzle + D1 + R2 の Worker → api.mizora.dev
```

設計と責務の境界は [ARCHITECTURE.md](ARCHITECTURE.md)、環境構築・検証・運用手順は [DEVELOPMENT.md](DEVELOPMENT.md) を参照。

## すぐ動かす

Bun 1.4.2 と Node.js 22.23 以上が必要。

```sh
bun install --frozen-lockfile
bun run dev            # http://localhost:3000
```

`main` への push で Cloudflare Pages と Worker の両方が本番にデプロイされる。

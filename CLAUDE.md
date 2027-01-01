# CLAUDE.md

Guidance for Claude Code in this repository. Details live in:

- [README.md](README.md) — pages, layout, quick start
- [ARCHITECTURE.md](ARCHITECTURE.md) — boundaries, data flow, write-safety design, open issues
- [DEVELOPMENT.md](DEVELOPMENT.md) — tooling, checks, CI/deploy, D1 migrations, Cloudflare Access

## Commands

Root (Bun 1.4.2; if the local `bun` differs, use `npx bun@1.4.2 install` so `bun.lock` stays text — never commit a `bun.lockb`, here or in the Worker):

- `bun run dev` — Next dev server (Turbopack)
- `bun run check` — Biome for frontend, shared types, scripts, and Worker
- `bun run typecheck` — frontend types
- `bun run check:worker` — Worker types + Vitest
- `bun run build && bun run check:export` — static export to `out/` and its checks
- `bun run format` — Biome auto-fix

Worker (`workers/site-api/`, Cloudflare `cf` CLI + Vite, no wrangler; Node 26, pinned in `.node-version`): `bun run dev`, `bun run test:run`, `bun run db:migrate:local` / `db:reset:local` / `db:seed:local`, `bun run cf-typegen` (types go to `.cloudflare/types/`, gitignored).

## Repository shape

- `src/` — Next.js 16 static export (`output: "export"`) on Cloudflare Pages. `main` has `/`, `/diary`, `/reading`, and `/lab` with its six pages.
- `workers/site-api/` — Hono Worker on `api.mizora.dev`: `/api/diary`, `/api/books`, `/images/:key`, `/admin/*`. `GET /` redirects to `https://mizora.dev/diary/`.
- `shared/types/` — API types shared by both (`DiaryEntry`, `Book`). Change the type there, not in a copy.
- `/lab` is a three.js room of monitors (`src/components/lab/room/`) that shows the past designs lain chose: `tropical`, `void`, `letters`, `text-delta`, `daybreak`, `thaw` (`src/components/lab/works.ts`). The `void` and `letters` scenes are shared by their page and their monitor. `daybreak` and `thaw` are two switches whose engines (`src/components/lab/switches/*.js`) were moved in as written; their monitors play a 4×4 sheet of page captures (`public/assets/lab/<id>.webp`). The other removed experiments (`/blog`, `/fragments/001`) live on the `archive/experiments` branch. Do not reintroduce them on `main` unless asked.

## Rules

- **Pushing to `main` deploys to production** (Cloudflare Pages and Workers Builds are GitHub-connected). Push only when the user asks.
- D1 schema: SQL in `workers/site-api/migrations/` is the source of truth; keep `src/schema.ts` aligned. Add migrations, never rewrite applied ones. Read the "既存 DB に適用するとき" section of DEVELOPMENT.md before applying to an existing DB.
- `/admin*` re-verifies the Cloudflare Access JWT in the Worker (`src/access.ts`, fail-closed) and applies `csrf()`. Locally, set `DEV_BYPASS_ACCESS=true` in `.dev.vars`; `cloudflare.config.ts` declares it only in development mode, so it never reaches a build. Admin POST/DELETE in tests must send a same-origin `Origin` header.
- Each page sets its own fonts on its root element; the root layout loads only Geist Sans/Mono and DotGothic16.
- Reference static assets by root paths (`/assets/...`, `/music/...`).
- Biome: 100-char lines, double quotes; must pass for CI.
- `@/*` maps to `./src/*`.

## Gotchas

- Worker config lives only in `workers/site-api/cloudflare.config.ts`. Vitest reads it too (`config: true`). Test storage is isolated per file, not per test; `test/setup.ts` empties it before each test.
- `cf` D1 commands take the database ID, not the name, and have no `--file`; pass SQL as `--sql="$(cat file.sql)"`.
- `/diary` uses mock data (`src/data/diary.ts`) in development; `/reading` always calls the API.
- `/reading` builds a three.js study from the API data (`src/components/reading/study/`): `arrange.ts` places the books, `bookModel.ts` prints spines and covers, `room.ts` is the furniture and lights. Cover hosts without CORS get a cloth cover. Without WebGL the page falls back to the list.
- Uploaded photos are resized in the browser to 2048px JPEG, which strips EXIF (including GPS). `taken_at` is extracted beforehand and stored as naive camera-local `YYYY-MM-DDTHH:MM:SS`; render it as-is.
- `next build` fetches Google Fonts and occasionally times out; rerun before debugging.

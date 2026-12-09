import { bindings, defineConfig, defineWorker } from "cf/config";

// Imported by vitest.config.mts, which cannot read this file on its own.
export const worker = defineWorker({
  name: "site-api",
  compatibilityDate: "2026-05-03",
  compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
  entrypoint: "src/index.ts",
  workersDev: false,
  previewUrls: false,
  observability: { enabled: true },
  domains: ["api.mizora.dev"],
  env: {
    ACCESS_TEAM_DOMAIN: bindings.text("https://lainss.cloudflareaccess.com"),
    ACCESS_AUD: bindings.text("330c50f50e0f7e5feabdee1adfd562ed691f9a9834c847c9edb6e2aa8550904b"),
    DB: bindings.d1({ name: "photo-diary-db", id: "dd81fbf3-0394-43bf-bd1b-7c7e3a70b840" }),
    BUCKET: bindings.r2({ name: "photo-diary-photos" }),
  },
});

// `cf dev` only passes .dev.vars keys that the config declares. Declare the /admin bypass in
// development mode only, so builds and deploys never carry it; its value still comes from
// the untracked .dev.vars (see .dev.vars.example).
export default defineConfig(({ mode }) => ({
  worker:
    mode === "development"
      ? { ...worker, env: { ...worker.env, DEV_BYPASS_ACCESS: bindings.secret() } }
      : worker,
}));

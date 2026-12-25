// Augments the auto-generated Env interface with values cloudflare.config.ts does not declare.
interface Env {
  // Local-only escape hatch for /admin (see .dev.vars.example). Never set in production.
  DEV_BYPASS_ACCESS?: string;
}

// Bundled browser code as a string; see browserScript() in vite.config.mts.
declare module "*?browser" {
  const code: string;
  export default code;
}

// Augments the auto-generated Env interface with values wrangler.jsonc does not declare.
interface Env {
  // Local-only escape hatch for /admin (see .dev.vars.example). Never set in production.
  DEV_BYPASS_ACCESS?: string;
}

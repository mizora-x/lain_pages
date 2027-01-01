import { exports } from "cloudflare:workers";

if (!exports.default) throw new Error("The Worker has no default export");

/** The Worker under test, called through its real fetch handler. */
export const site = exports.default;

import type { MiddlewareHandler } from "hono";
import { verifyWithJwks } from "hono/jwt";

// Cloudflare Access already blocks unauthenticated requests at the edge, but a
// mistyped Access path or a new hostname would silently expose /admin. This
// middleware re-verifies the Access JWT inside the Worker so that any such
// misconfiguration denies instead of allowing (fail-closed).
export const requireAccess: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  if (c.env.DEV_BYPASS_ACCESS === "true") return next();

  const teamDomain = c.env.ACCESS_TEAM_DOMAIN;
  const aud = c.env.ACCESS_AUD;
  if (!teamDomain || !aud) {
    console.error("Cloudflare Access verification is not configured");
    return c.text("Forbidden", 403);
  }

  const token = c.req.header("Cf-Access-Jwt-Assertion");
  if (!token) return c.text("Forbidden", 403);

  try {
    await verifyWithJwks(token, {
      jwks_uri: `${teamDomain}/cdn-cgi/access/certs`,
      allowedAlgorithms: ["RS256"],
      verification: { iss: teamDomain, aud },
    });
  } catch {
    return c.text("Forbidden", 403);
  }
  return next();
};

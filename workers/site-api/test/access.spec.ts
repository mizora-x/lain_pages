import { env } from "cloudflare:workers";
import { sign } from "hono/jwt";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/index";
import adminRoutes from "../src/routes/admin";
import { site } from "./site";

const TEAM = "https://team.example.cloudflareaccess.com";
const AUD = "test-aud";
// Production shape: Access configured, no local bypass.
const prodEnv = {
  ...env,
  DEV_BYPASS_ACCESS: undefined,
  ACCESS_TEAM_DOMAIN: TEAM,
  ACCESS_AUD: AUD,
} as unknown as Env;

let privateJwk: JsonWebKey;
let publicJwk: JsonWebKey;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const meta = { kid: "test-kid", alg: "RS256" };
  privateJwk = {
    ...((await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey),
    ...meta,
  };
  publicJwk = {
    ...((await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey),
    ...meta,
  };
});

afterEach(() => vi.restoreAllMocks());

function serveJwks() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    expect(String(input)).toBe(`${TEAM}/cdn-cgi/access/certs`);
    return Response.json({ keys: [publicJwk] });
  });
}

async function token(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return sign({ iss: TEAM, aud: [AUD], exp: now + 600, ...overrides }, privateJwk, "RS256");
}

const getBooks = (headers: Record<string, string>, e: Env = prodEnv) =>
  adminRoutes.request("/books", { headers }, e);

describe("Cloudflare Access verification on /admin", () => {
  it("allows a valid Access JWT", async () => {
    serveJwks();
    const res = await getBooks({ "Cf-Access-Jwt-Assertion": await token() });
    expect(res.status).toBe(200);
  });

  it("denies requests without the Access header", async () => {
    const res = await getBooks({});
    expect(res.status).toBe(403);
  });

  it("denies the bare /admin and /admin/ paths", async () => {
    for (const path of ["/admin", "/admin/"]) {
      const res = await app.request(path, {}, prodEnv);
      expect(res.status, path).toBe(403);
    }
  });

  it.each([
    ["wrong audience", { aud: ["other-app"] }],
    ["wrong issuer", { iss: "https://evil.cloudflareaccess.com" }],
    ["expired token", { exp: Math.floor(Date.now() / 1000) - 60 }],
  ])("denies a token with a %s", async (_label, overrides) => {
    serveJwks();
    const res = await getBooks({ "Cf-Access-Jwt-Assertion": await token(overrides) });
    expect(res.status).toBe(403);
  });

  it("denies a token signed by a key that is not in the JWKS", async () => {
    serveJwks();
    const good = await token();
    const [header, payload] = good.split(".");
    const forged = `${header}.${payload}.${"A".repeat(342)}`;
    const res = await getBooks({ "Cf-Access-Jwt-Assertion": forged });
    expect(res.status).toBe(403);
  });

  it("denies everything when Access is not configured", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const unconfigured = { ...prodEnv, ACCESS_TEAM_DOMAIN: "", ACCESS_AUD: "" } as unknown as Env;
    const res = await getBooks({ "Cf-Access-Jwt-Assertion": await token() }, unconfigured);
    expect(res.status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("skips verification only when DEV_BYPASS_ACCESS is exactly 'true'", async () => {
    const bypass = (value: string) =>
      getBooks({}, { ...prodEnv, DEV_BYPASS_ACCESS: value } as unknown as Env);
    expect((await bypass("true")).status).toBe(200);
    expect((await bypass("1")).status).toBe(403);
  });

  it("leaves public routes untouched", async () => {
    const res = await app.request("/api/books", {}, prodEnv);
    expect(res.status).toBe(200);
  });
});

describe("CSRF protection on /admin", () => {
  it("rejects a cross-origin form POST", async () => {
    const fd = new FormData();
    fd.append("title", "csrf");
    const res = await site.fetch("http://example.com/admin/books", {
      method: "POST",
      headers: { Origin: "https://attacker.example" },
      body: fd,
    });
    expect(res.status).toBe(403);
  });

  it("rejects a POST that carries no Origin", async () => {
    const res = await site.fetch("http://example.com/admin/books/1/delete", { method: "POST" });
    expect(res.status).toBe(403);
  });
});

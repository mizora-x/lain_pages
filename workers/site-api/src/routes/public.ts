import { Hono } from "hono";
import { isPublicPostImage } from "../data/posts";

const pub = new Hono<{ Bindings: Env }>();

// The diary UI lives on the static site; this host serves only APIs, images, and /admin.
pub.get("/", (c) => c.redirect("https://mizora.dev/diary/", 302));

pub.get("/images/:key{.+}", async (c) => {
  const key = c.req.param("key");
  if (!key.startsWith("posts/")) return c.notFound();
  if (!(await isPublicPostImage(c.env.DB, key))) return c.notFound();
  const obj = await c.env.BUCKET.get(key);
  if (!obj) return c.notFound();

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("x-content-type-options", "nosniff");
  return new Response(obj.body, { headers });
});

export default pub;

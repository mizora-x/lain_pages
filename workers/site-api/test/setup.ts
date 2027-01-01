import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach } from "vitest";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// Storage is isolated per test file, not per test, so empty it before each one. This also
// drops the reading records that historical migrations import, and the triggers that tests
// create to make a statement fail.
beforeEach(async () => {
  const triggers = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'trigger'",
  ).all<{ name: string }>();
  for (const { name } of triggers.results) await env.DB.prepare(`DROP TRIGGER ${name}`).run();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM post_deletions"),
    env.DB.prepare("DELETE FROM post_images"),
    env.DB.prepare("DELETE FROM posts"),
    env.DB.prepare("DELETE FROM books"),
    env.DB.prepare("DELETE FROM sqlite_sequence WHERE name IN ('posts', 'post_images', 'books')"),
  ]);
  const { objects } = await env.BUCKET.list();
  if (objects.length) await env.BUCKET.delete(objects.map((object) => object.key));
});

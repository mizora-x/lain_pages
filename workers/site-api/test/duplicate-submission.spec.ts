import { env } from "cloudflare:workers";
import { afterEach, expect, it, vi } from "vitest";
import { getPendingPostDeletions } from "../src/data/post-deletions";
import app from "../src/index";

afterEach(() => vi.restoreAllMocks());

type Submission = { key?: string; title?: string; bytes?: number[] };
const KEY = "0f0e0d0c-0b0a-4908-8706-050403020100";

const submit = ({ key = KEY, title = "one post", bytes = [1, 2] }: Submission = {}) => {
  const form = new FormData();
  if (key) form.append("submission_key", key);
  form.append("title", title);
  form.append("posted_on", "2026-09-14");
  for (const i of [0, 1]) {
    form.append("images", new File([new Uint8Array([...bytes, i])], `${i}.jpg`));
    form.append("taken_at", "");
  }
  return app.request(
    "/admin/posts",
    { method: "POST", headers: { Origin: "http://localhost" }, body: form },
    env,
  );
};

const diary = async () =>
  (await (await app.request("/api/diary", {}, env)).json()) as { id: string; photos: unknown[] }[];
const storedKeys = async () => (await env.BUCKET.list()).objects.map((object) => object.key);
const postCount = () => env.DB.prepare("SELECT COUNT(*) AS n FROM posts").first<number>("n");

// Hold the first R2 write so another request can arrive while the post is pending.
function pauseFirstPut() {
  let release!: () => void;
  let entered!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const put = env.BUCKET.put.bind(env.BUCKET);
  vi.spyOn(env.BUCKET, "put").mockImplementationOnce(async (...args) => {
    entered();
    await gate;
    return put(...args);
  });
  return { release, started };
}

it("issues a fresh key with every new-post form", async () => {
  const issued = async () => {
    const page = await (await app.request("/admin/new", {}, env)).text();
    return /name="submission_key" value="([^"]+)"/.exec(page)?.[1] ?? "";
  };
  const first = await issued();
  expect(first).not.toBe(await issued());
  expect((await submit({ key: first })).status).toBe(200);
});

it.each(["", "not-a-uuid"])("rejects a submission without a valid key (%j)", async (key) => {
  expect((await submit({ key })).status).toBe(400);
  expect(await postCount()).toBe(0);
});

it("returns the existing post when a completed submission is sent again", async () => {
  const first = await submit();
  const put = vi.spyOn(env.BUCKET, "put");
  const second = await submit();
  expect(second.status).toBe(200);
  expect(await second.json()).toEqual(await first.json());
  expect(put).not.toHaveBeenCalled();
  expect(await diary()).toHaveLength(1);
  expect(await storedKeys()).toHaveLength(2);
});

it("creates one post when both requests are sent at once", async () => {
  const responses = await Promise.all([submit(), submit()]);
  // The loser sees either the finished post or one still being saved.
  const statuses = responses.map((response) => response.status).sort();
  expect(statuses[0]).toBe(200);
  expect([200, 409]).toContain(statuses[1]);
  expect(await postCount()).toBe(1);
  expect((await diary())[0].photos).toHaveLength(2);
  expect(await storedKeys()).toHaveLength(2);
});

it("rejects a duplicate during upload without disturbing the first request", async () => {
  const { release, started } = pauseFirstPut();
  const first = submit();
  await started;
  try {
    const duplicate = await submit();
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({ error: expect.stringContaining("保存中") });
    expect(await getPendingPostDeletions(env.DB)).toEqual([]);
  } finally {
    release();
    await first;
  }
  expect((await first).status).toBe(200);
  expect((await submit()).status).toBe(200);
  expect(await diary()).toHaveLength(1);
  expect(await storedKeys()).toHaveLength(2);
});

it("accepts the same submission again after a failed upload was rolled back", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(env.BUCKET, "put").mockRejectedValueOnce(new Error("R2 unavailable"));
  expect((await submit()).status).toBe(500);
  expect(await postCount()).toBe(0);
  expect((await submit()).status).toBe(200);
  expect((await diary())[0].photos).toHaveLength(2);
  expect(await postCount()).toBe(1);
  expect(await storedKeys()).toHaveLength(2);
});

it("accepts the submission again once an interrupted post is deleted in the admin", async () => {
  await env.DB.prepare(
    "INSERT INTO posts (id, posted_on, publication_state, upload_token, submission_key) VALUES (1, '2026-09-14', 'pending', 'token', ?)",
  )
    .bind(KEY)
    .run();
  expect((await submit()).status).toBe(409);
  await app.request(
    "/admin/posts/1/delete",
    { method: "POST", headers: { Origin: "http://localhost" } },
    env,
  );
  expect((await submit()).status).toBe(200);
  expect(await diary()).toHaveLength(1);
});

it.each<Submission>([{ title: "edited" }, { bytes: [1, 2, 3] }])(
  "reports edits made after the post was saved instead of dropping them (%j)",
  async (edit) => {
    const { id } = (await (await submit()).json()) as { id: number };
    const response = await submit(edit);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: expect.stringContaining("保存済み"), id });
    expect(await diary()).toHaveLength(1);
  },
);

it("keeps identical contents submitted from separate forms as separate posts", async () => {
  await submit();
  await submit({ key: crypto.randomUUID() });
  expect(await diary()).toHaveLength(2);
});

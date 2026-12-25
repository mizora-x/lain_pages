import { Hono } from "hono";
import { getPendingPostDeletions } from "../../data/post-deletions";
import { getPendingUploads, getRecentPosts } from "../../data/posts";
import { createPost, PostConflictError, PostCreationError } from "../../services/create-post";
import { deletePost, PostDeletionError } from "../../services/delete-post";
import { renderAdminPosts, renderDeleteFailure, renderNewPost } from "../../views/admin-posts";

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

const CONFLICT_MESSAGES: Record<PostConflictError["reason"], string> = {
  pending:
    "同じ投稿を保存中です。少し待ってから再送してください。変わらない場合は、管理画面の「保存中・未完了の投稿」から削除してから再送してください。",
  changed:
    "この投稿は変更前の内容で保存済みです。管理画面で確認し、必要なら新しい投稿として作り直してください。",
};

const admin = new Hono<{ Bindings: Env }>();

admin.get("/", async (c) => {
  const posts = await getRecentPosts(c.env.DB);
  const pendingDeletions = await getPendingPostDeletions(c.env.DB);
  const pendingUploads = await getPendingUploads(c.env.DB);
  c.header("Cache-Control", "no-store");
  return c.html(renderAdminPosts(posts, pendingDeletions, pendingUploads));
});

admin.get("/new", (c) => {
  const today = new Date().toISOString().slice(0, 10);
  c.header("Cache-Control", "no-store");
  return c.html(renderNewPost(today, crypto.randomUUID()));
});

admin.post("/posts", async (c) => {
  const formData = await c.req.formData();
  const submissionKey = String(formData.get("submission_key") ?? "");
  if (!UUID.test(submissionKey)) return c.json({ error: "invalid submission_key" }, 400);
  const title = String(formData.get("title") ?? "").trim();
  const caption = String(formData.get("caption") ?? "").trim();
  const today = new Date().toISOString().slice(0, 10);
  const posted_on = String(formData.get("posted_on") ?? today) || today;
  // Pair each image with its taken_at before filtering, so dropping a
  // zero-byte file can't shift a later image's taken_at onto it.
  const rawTakenAts = formData.getAll("taken_at");
  const images = formData
    .getAll("images")
    .map((file, i) => ({ file, takenAt: String(rawTakenAts[i] ?? "") || null }))
    .filter(
      (image): image is { file: File; takenAt: string | null } =>
        image.file instanceof File && image.file.size > 0,
    );
  if (images.length === 0) return c.json({ error: "no images" }, 400);

  try {
    const postId = await createPost(c.env, { submissionKey, title, caption, posted_on, images });
    return c.json({ ok: true, id: postId });
  } catch (error) {
    if (error instanceof PostConflictError) {
      return c.json({ error: CONFLICT_MESSAGES[error.reason], id: error.postId }, 409);
    }
    console.error(
      "Post creation failed",
      error instanceof PostCreationError
        ? {
            postId: error.postId,
            uploadToken: error.uploadToken,
            attemptedKeys: error.attemptedKeys,
            cleanupFailures: error.cleanupFailures.map((failure) => failure.step),
          }
        : { unexpected: true },
    );
    return c.json({ error: "Failed to save post" }, 500);
  }
});

admin.delete("/posts/:id{[0-9]+}", async (c) => {
  const id = Number(c.req.param("id"));
  try {
    const ok = await deletePost(c.env, id);
    if (!ok) return c.json({ error: "not found" }, 404);
    return c.json({ ok: true });
  } catch (error) {
    logDeletionFailure(id, error);
    return c.json({ error: "Failed to delete post. Please retry." }, 500);
  }
});

// HTML-form-friendly variant (browsers can't POST DELETE from <form>)
admin.post("/posts/:id{[0-9]+}/delete", async (c) => {
  const id = Number(c.req.param("id"));
  try {
    const ok = await deletePost(c.env, id);
    if (!ok) return c.notFound();
    return c.redirect("/admin");
  } catch (error) {
    logDeletionFailure(id, error);
    c.header("Cache-Control", "no-store");
    return c.html(renderDeleteFailure(id), 500);
  }
});

function logDeletionFailure(postId: number, error: unknown) {
  console.error("Post deletion failed", {
    postId,
    step: error instanceof PostDeletionError ? error.step : "unknown",
  });
}

export default admin;

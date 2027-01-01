import { env } from "cloudflare:workers";
import { getRecentPosts } from "../src/data/posts";

// The published view of one post, as /api/diary sees it (null when hidden).
export const getPublishedPost = async (id: number) =>
  (await getRecentPosts(env.DB)).find((post) => post.id === id) ?? null;

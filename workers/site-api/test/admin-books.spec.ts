import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { site } from "./site";

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM books").run();
});

describe("admin books pages", () => {
  it("GET /admin/books lists books with cover/status/edit/delete and no-store", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, author, status, rating, cover_url) VALUES (1, 'UNIXという考え方', '田中', 'done', 4, 'https://example.com/cover.jpg')",
    ).run();
    const res = await site.fetch("http://example.com/admin/books");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("UNIXという考え方");
    expect(body).toContain("/admin/books/new");
    expect(body).toContain('href="/admin/books/1/edit"');
    expect(body).toContain('src="https://example.com/cover.jpg"');
    expect(body).toContain('action="/admin/books/1/status"');
  });

  it("GET /admin/books/new returns the create form", async () => {
    const res = await site.fetch("http://example.com/admin/books/new");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('action="/admin/books"');
    expect(body).toContain('name="title"');
    expect(body).toContain('name="status"');
  });

  it("GET /admin/books/new fills the form from the bookmarklet's query", async () => {
    const query = new URLSearchParams({
      title: "テスト自動化実践ガイド",
      author: "末村 拓也",
      isbn: "978-4798172811",
      cover_url: "https://m.media-amazon.com/images/I/81RoRTITzOL._SL1500_.jpg",
      amazon_url: "javascript:alert(1)",
    });
    const body = await (await site.fetch(`http://example.com/admin/books/new?${query}`)).text();
    expect(body).toContain('value="テスト自動化実践ガイド"');
    expect(body).toContain('value="末村 拓也"');
    expect(body).toContain('value="9784798172811"');
    expect(body).toContain('src="https://m.media-amazon.com/images/I/81RoRTITzOL._SL1500_.jpg"');
    expect(body).not.toContain("javascript:alert(1)");
  });

  it("GET /admin/books/new warns about a book that is already on the shelf", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, isbn, category) VALUES (7, '登録済みの本', '9784798172811', '情報技術')",
    ).run();
    const body = await (
      await site.fetch("http://example.com/admin/books/new?title=別の題&isbn=9784798172811")
    ).text();
    expect(body).toContain('<a href="/admin/books/7/edit">登録済みの本</a>');
    expect(body).toContain('<option value="情報技術">');
  });

  it("POST /admin/books creates a book and redirects to the list", async () => {
    const fd = new FormData();
    fd.append("title", "新しい本");
    fd.append("author", "著者A");
    fd.append("kind", "book");
    fd.append("status", "reading");
    fd.append("rating", "");
    const res = await site.fetch("http://example.com/admin/books", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/books");

    const list = await (await site.fetch("http://example.com/admin/books")).text();
    expect(list).toContain("新しい本");
    expect(list).toContain("読書中");
  });

  it("POST /admin/books with a blank title returns 400", async () => {
    const fd = new FormData();
    fd.append("title", "   ");
    const res = await site.fetch("http://example.com/admin/books", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
    });
    expect(res.status).toBe(400);
  });

  it("GET /admin/books/:id/edit shows the prefilled form", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, author, status) VALUES (2, '編集対象', '著者B', 'to_read')",
    ).run();
    const res = await site.fetch("http://example.com/admin/books/2/edit");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('value="編集対象"');
    expect(body).toContain('value="著者B"');
    expect(body).toContain('action="/admin/books/2"');
    expect(body).toContain('action="/admin/books/2/delete"');
  });

  it("GET /admin/books/:id/edit returns 404 for an unknown id", async () => {
    const res = await site.fetch("http://example.com/admin/books/9999/edit");
    expect(res.status).toBe(404);
  });

  it("POST /admin/books/:id updates fields and redirects to the list", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, status) VALUES (3, '更新前', 'to_read')",
    ).run();
    const fd = new FormData();
    fd.append("title", "更新後");
    fd.append("status", "done");
    fd.append("rating", "5");
    fd.append("finished_on", "2026-08-01");
    const res = await site.fetch("http://example.com/admin/books/3", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/books");

    const edit = await (await site.fetch("http://example.com/admin/books/3/edit")).text();
    expect(edit).toContain('value="更新後"');
    expect(edit).toContain('value="2026-08-01"');
  });

  it("POST /admin/books/:id returns 404 for an unknown id", async () => {
    const fd = new FormData();
    fd.append("title", "x");
    const res = await site.fetch("http://example.com/admin/books/9999", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
    });
    expect(res.status).toBe(404);
  });

  it("POST /admin/books/:id/status updates only the status, leaving other fields intact", async () => {
    await env.DB.prepare(
      `INSERT INTO books (id, title, author, rating, note, status)
			 VALUES (5, 'ステータスのみ更新', '著者C', 5, 'メモは残るはず', 'to_read')`,
    ).run();
    const fd = new FormData();
    fd.append("status", "reading");
    const res = await site.fetch("http://example.com/admin/books/5/status", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/books#book-5");

    const edit = await (await site.fetch("http://example.com/admin/books/5/edit")).text();
    expect(edit).toContain('value="著者C"');
    expect(edit).toContain("メモは残るはず");
    const list = await (await site.fetch("http://example.com/admin/books")).text();
    expect(list).toContain("ステータスのみ更新");
  });

  it("POST /admin/books/:id/status rejects an invalid status", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, status) VALUES (6, '不正ステータス対象', 'to_read')",
    ).run();
    const fd = new FormData();
    fd.append("status", "not-a-real-status");
    const res = await site.fetch("http://example.com/admin/books/6/status", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
    });
    expect(res.status).toBe(400);
  });

  it("POST /admin/books/:id/status returns 404 for an unknown id", async () => {
    const fd = new FormData();
    fd.append("status", "done");
    const res = await site.fetch("http://example.com/admin/books/9999/status", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      body: fd,
    });
    expect(res.status).toBe(404);
  });

  it("POST /admin/books/:id/delete removes the book and redirects to the list", async () => {
    await env.DB.prepare(
      "INSERT INTO books (id, title, status) VALUES (4, '削除対象', 'to_read')",
    ).run();
    const res = await site.fetch("http://example.com/admin/books/4/delete", {
      method: "POST",
      headers: { Origin: "http://example.com" },
      redirect: "manual",
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/admin/books");

    const list = await (await site.fetch("http://example.com/admin/books")).text();
    expect(list).not.toContain("削除対象");
  });

  it("POST /admin/books/:id/delete returns 404 for an unknown id", async () => {
    const res = await site.fetch("http://example.com/admin/books/9999/delete", {
      method: "POST",
      headers: { Origin: "http://example.com" },
    });
    expect(res.status).toBe(404);
  });
});

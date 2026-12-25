import { desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { createDb } from "../db";
import { books } from "../schema";

export type Book = typeof books.$inferSelect;
export type NewBook = typeof books.$inferInsert;

export const getBooks = async (d1: D1Database): Promise<Book[]> => {
  const db = createDb(d1);
  return db.select().from(books).orderBy(desc(books.updated_at), desc(books.id));
};

export const getBook = async (d1: D1Database, id: number): Promise<Book | null> => {
  const db = createDb(d1);
  const [book] = await db.select().from(books).where(eq(books.id, id)).limit(1);
  return book ?? null;
};

export const getCategories = async (d1: D1Database): Promise<string[]> => {
  const db = createDb(d1);
  const rows = await db
    .select({ category: books.category })
    .from(books)
    .where(isNotNull(books.category))
    .groupBy(books.category)
    .orderBy(desc(sql`count(*)`));
  return rows.flatMap((row) => row.category ?? []);
};

export const findSameBook = async (
  d1: D1Database,
  book: Pick<Partial<NewBook>, "title" | "isbn" | "amazon_url">,
): Promise<Book | null> => {
  const db = createDb(d1);
  const [same] = await db
    .select()
    .from(books)
    .where(
      or(
        book.title ? eq(books.title, book.title) : undefined,
        book.isbn ? eq(books.isbn, book.isbn) : undefined,
        book.amazon_url ? eq(books.amazon_url, book.amazon_url) : undefined,
      ),
    )
    .limit(1);
  return same ?? null;
};

export const createBook = async (d1: D1Database, input: NewBook): Promise<Book> => {
  const db = createDb(d1);
  const [book] = await db.insert(books).values(input).returning();
  return book;
};

export const updateBook = async (
  d1: D1Database,
  id: number,
  patch: Partial<NewBook>,
): Promise<Book | null> => {
  const db = createDb(d1);
  const [book] = await db
    .update(books)
    .set({ ...patch, updated_at: sql`CURRENT_TIMESTAMP` })
    .where(eq(books.id, id))
    .returning();
  return book ?? null;
};

export const deleteBook = async (d1: D1Database, id: number): Promise<boolean> => {
  const db = createDb(d1);
  const result = await db.delete(books).where(eq(books.id, id)).returning({ id: books.id });
  return result.length > 0;
};

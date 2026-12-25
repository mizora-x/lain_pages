"use client";

import type { Book } from "@/data/books";
import { Seal } from "./Seal";
import { coverAt, STATUS_LABEL, stars } from "./theme";

export function BookList({ books, onOpen }: { books: Book[]; onOpen: (id: number) => void }) {
  return (
    <div className="reading-book-list">
      {books.map((book) => (
        <button
          key={book.id}
          type="button"
          onClick={() => onOpen(book.id)}
          className="reading-book-card"
          data-status={book.status}
        >
          <span className="reading-card-cover">
            {book.coverUrl && <img src={coverAt(book.coverUrl, 240)} alt="" loading="lazy" />}
          </span>
          <span className="reading-card-body">
            <span className="reading-card-title">{book.title}</span>
            {book.author && <span className="reading-card-author">{book.author}</span>}
            <span className="reading-card-meta">
              {book.status === "done" && <Seal />}
              <span>{STATUS_LABEL[book.status]}</span>
              {book.rating ? (
                <span className="reading-stars" role="img" aria-label={`評価 ${book.rating} / 5`}>
                  {stars(book.rating)}
                </span>
              ) : null}
              {book.finishedOn && <span>{book.finishedOn}</span>}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

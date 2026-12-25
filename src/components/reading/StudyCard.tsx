"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Book } from "@/data/books";
import { STATUS_LABEL, stars } from "./theme";

interface Props {
  book: Book;
  onStep: (delta: number) => void;
  onClose: () => void;
}

/** Details of the book in the hand. */
export function StudyCard({ book, onStep, onClose }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onStep(-1);
      if (event.key === "ArrowRight") onStep(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onStep]);

  return (
    <section className="study-card" ref={ref} tabIndex={-1} aria-labelledby="study-card-title">
      <p className="study-card-meta">
        <span className="study-card-status" data-status={book.status}>
          {STATUS_LABEL[book.status]}
        </span>
        {book.category && <span>{book.category}</span>}
        {book.rating !== null && (
          <span role="img" aria-label={`5点中${book.rating}点`}>
            {stars(book.rating)}
          </span>
        )}
      </p>
      <h2 id="study-card-title">{book.title}</h2>
      <p>{[book.author, book.publisher].filter(Boolean).join(" / ")}</p>
      {book.finishedOn && <p>{book.finishedOn} 読了</p>}
      {book.note && <p className="study-card-note">{book.note}</p>}
      {book.amazonUrl && (
        <p>
          <a href={book.amazonUrl} target="_blank" rel="noopener noreferrer">
            Amazonで見る
          </a>
        </p>
      )}
      <div className="study-card-actions">
        <button type="button" onClick={() => onStep(-1)} aria-label="前の本">
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onStep(1)} aria-label="次の本">
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={onClose}>
          棚に戻す
        </button>
      </div>
    </section>
  );
}

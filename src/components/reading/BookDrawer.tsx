"use client";

import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Book } from "@/data/books";
import { Seal } from "./Seal";
import { coverAt, STATUS_LABEL, stars } from "./theme";

export function BookDrawer({ book, onClose }: { book: Book; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);
  const details = [
    ["分類", book.category],
    ["出版社", book.publisher],
    ["読みはじめ", book.startedOn],
    ["読了日", book.finishedOn],
  ].filter((entry): entry is [string, string] => !!entry[1]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: native dialog handles Escape through onCancel; click only dismisses the backdrop.
    <dialog
      ref={dialogRef}
      aria-labelledby="reading-book-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          onClose();
      }}
      className="reading-dialog"
    >
      <button type="button" onClick={onClose} aria-label="閉じる" className="reading-dialog-close">
        <X size={18} aria-hidden="true" />
      </button>
      <div className="reading-dialog-layout">
        <div className="reading-dialog-cover">
          {book.coverUrl ? (
            <img src={coverAt(book.coverUrl, 800)} alt="" />
          ) : (
            <span className="reading-dialog-nocover" aria-hidden="true">
              {book.title}
            </span>
          )}
        </div>
        <div className="reading-dialog-body">
          <p className="reading-dialog-status" data-status={book.status}>
            {book.status === "done" && <Seal />}
            {STATUS_LABEL[book.status]}
            {book.rating ? (
              <span className="reading-stars" role="img" aria-label={`評価 ${book.rating} / 5`}>
                {stars(book.rating)}
              </span>
            ) : null}
          </p>
          <h2 id="reading-book-title">{book.title}</h2>
          {book.author && <p className="reading-dialog-author">{book.author}</p>}
          {book.note && <p className="reading-dialog-note">{book.note}</p>}
          {details.length > 0 && (
            <dl className="reading-dialog-details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {book.amazonUrl && (
            <a
              href={book.amazonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="reading-dialog-link"
            >
              Amazonで見る
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}

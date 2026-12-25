"use client";

import { useEffect, useRef, useState } from "react";
import { Seal } from "./Seal";
import type { ShelfItem } from "./shelfLayout";
import { bookLabel, coverAt } from "./theme";

interface FaceButtonProps {
  item: Extract<ShelfItem, { type: "face" }>;
  onOpen: (id: number) => void;
  onMeasure: (id: number, aspect: number) => void;
}

export function FaceButton({ item, onOpen, onMeasure }: FaceButtonProps) {
  const { book, width, height, marginLeft } = item;
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // Cached images are already `complete` by the time the onLoad listener
  // attaches, so the "load" event never fires for them — check on mount too.
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth && img.naturalHeight) {
      onMeasure(book.id, img.naturalWidth / img.naturalHeight);
    }
  }, [book.id, onMeasure]);
  return (
    <button
      type="button"
      onClick={() => onOpen(book.id)}
      aria-label={bookLabel(book)}
      title={bookLabel(book)}
      className="shelf-book shelf-face"
      style={{ width, height, marginLeft }}
    >
      {book.coverUrl && !failed ? (
        <img
          ref={imgRef}
          src={coverAt(book.coverUrl, 500)}
          alt=""
          onError={() => setFailed(true)}
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth && naturalHeight) onMeasure(book.id, naturalWidth / naturalHeight);
          }}
        />
      ) : (
        <span className="shelf-face-title">{book.title}</span>
      )}
      {book.status === "done" && <Seal />}
    </button>
  );
}

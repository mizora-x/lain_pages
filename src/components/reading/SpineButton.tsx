"use client";

import type { CSSProperties } from "react";
import { Seal } from "./Seal";
import type { ShelfItem } from "./shelfLayout";
import { bookLabel } from "./theme";
import { useCoverPalette } from "./useCoverPalette";

interface SpineButtonProps {
  item: Extract<ShelfItem, { type: "spine" }>;
  onOpen: (id: number) => void;
}

export function SpineButton({ item, onOpen }: SpineButtonProps) {
  const { book, spine, lean, width, height, marginLeft } = item;
  const { ref, palette } = useCoverPalette(book.coverUrl);
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onOpen(book.id)}
      aria-label={bookLabel(book)}
      title={bookLabel(book)}
      className="shelf-book shelf-spine"
      style={
        {
          width,
          height,
          marginLeft,
          rotate: lean ? `${-lean}deg` : undefined,
          "--spine-background": palette?.background ?? spine.background,
          "--spine-foreground": palette?.foreground ?? spine.foreground,
          "--spine-band": palette?.band,
          "--spine-band-foreground": palette?.bandForeground,
        } as CSSProperties
      }
    >
      <span className="shelf-spine-title" style={{ fontSize: spine.font }}>
        <span>{spine.title}</span>
      </span>
      <span className="shelf-spine-foot">
        <span className="shelf-spine-author">{book.author}</span>
        {book.status === "done" && <Seal />}
      </span>
    </button>
  );
}

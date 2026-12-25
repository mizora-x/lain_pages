"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Book } from "@/data/books";
import { FaceButton } from "./FaceButton";
import { SpineButton } from "./SpineButton";
import { type Aspects, layoutShelf } from "./shelfLayout";

export function Shelf({ books, onOpen }: { books: Book[]; onOpen: (id: number) => void }) {
  const [aspects, setAspects] = useState<Aspects>({});
  const handleMeasure = useCallback((id: number, aspect: number) => {
    setAspects((prev) => (prev[id] === aspect ? prev : { ...prev, [id]: aspect }));
  }, []);

  // Width available to books, read from a zero-height ruler inside the case so
  // the CSS padding stays the only place that knows the frame's thickness.
  const rulerRef = useRef<HTMLDivElement>(null);
  const [budget, setBudget] = useState(0);
  useLayoutEffect(() => {
    const ruler = rulerRef.current;
    if (!ruler) return;
    const update = () => setBudget(ruler.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(ruler);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(
    () => (budget > 0 ? layoutShelf(books, budget, aspects) : []),
    [books, budget, aspects],
  );

  return (
    <div className="shelf-case">
      <div className="shelf-ruler">
        <div ref={rulerRef} />
      </div>
      {rows.map((row) => (
        <div key={row.items[0].book.id} className="shelf-row">
          <div className="shelf-bay" style={{ height: row.height + 30 }}>
            {row.items.map((item) =>
              item.type === "face" ? (
                <FaceButton
                  key={item.book.id}
                  item={item}
                  onOpen={onOpen}
                  onMeasure={handleMeasure}
                />
              ) : (
                <SpineButton key={item.book.id} item={item} onOpen={onOpen} />
              ),
            )}
          </div>
          <div className="shelf-board">
            {row.plates.map((plate) => (
              <span key={plate.label} className="shelf-plate" style={{ marginLeft: plate.left }}>
                {plate.label}
                <small>{plate.count}</small>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

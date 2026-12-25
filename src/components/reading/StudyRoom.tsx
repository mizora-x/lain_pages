"use client";

import { useEffect, useRef, useState } from "react";
import type { Book } from "@/data/books";
import type { Study } from "./study/createStudy";

interface Props {
  books: Book[];
  /** Books that match the filter; the others go dark on the shelf. */
  matches: Book[];
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  /** The browser cannot draw the room. */
  onUnavailable: () => void;
}

export function StudyRoom({ books, matches, selectedId, onSelect, onUnavailable }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [study, setStudy] = useState<Study | null>(null);
  const handlers = useRef({ onSelect, onUnavailable });
  useEffect(() => {
    handlers.current = { onSelect, onUnavailable };
  });

  useEffect(() => {
    const container = containerRef.current;
    const tip = tipRef.current;
    if (!container || !tip) return;
    const controller = new AbortController();
    let created: Study | null = null;
    async function open(container: HTMLElement, tip: HTMLElement) {
      try {
        // three.js is only downloaded by visitors who enter the study.
        const { createStudy } = await import("./study/createStudy");
        controller.signal.throwIfAborted();
        created = await createStudy({
          container,
          tip,
          books,
          signal: controller.signal,
          onSelect: (id) => handlers.current.onSelect(id),
        });
        if (controller.signal.aborted) created.dispose();
        else setStudy(created);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("The 3D study could not be opened", error);
        handlers.current.onUnavailable();
      }
    }
    void open(container, tip);
    return () => {
      controller.abort();
      created?.dispose();
      setStudy(null);
    };
  }, [books]);

  useEffect(() => {
    study?.setMatches(new Set(matches.map((book) => book.id)));
  }, [study, matches]);
  useEffect(() => {
    study?.select(selectedId);
  }, [study, selectedId]);

  return (
    <div className="study-room" ref={containerRef}>
      {!study && <output className="study-loading">本を並べています…</output>}
      <div className="study-tip" ref={tipRef} hidden />
    </div>
  );
}

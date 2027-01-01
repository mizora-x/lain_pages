"use client";

import { useEffect, useRef, useState } from "react";
import { createLetterGrid, LETTERS, type Letter } from "./letterScene";
import { ReturnLink } from "./ReturnLink";

export default function LetterGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<ReturnType<typeof createLetterGrid> | null>(null);
  const [letter, setLetter] = useState<Letter>("A");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const grid = createLetterGrid(canvas);
    gridRef.current = grid;
    const observer = new ResizeObserver(() =>
      grid.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, 2)),
    );
    observer.observe(canvas);
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      frame = requestAnimationFrame(tick);
      grid.step(now - last);
      last = now;
      grid.draw();
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      grid.dispose();
      gridRef.current = null;
    };
  }, []);

  useEffect(() => {
    gridRef.current?.setLetter(letter);
  }, [letter]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const next = LETTERS.find((each) => each === event.key.toUpperCase());
      if (next) setLetter(next);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-manipulation"
        aria-label="文字を並べて作った形に玉が落ちる画面"
        onPointerDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          gridRef.current?.spawn(event.clientX - box.left, event.clientY - box.top);
        }}
      />
      <ReturnLink>LAB</ReturnLink>
      <div className="absolute bottom-6 left-8 right-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-green-400 pointer-events-none">
        <fieldset className="flex gap-2 pointer-events-auto" aria-label="形を選ぶ">
          {LETTERS.map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={letter === each}
              onClick={() => setLetter(each)}
              className="h-11 w-11 cursor-pointer rounded-md border border-green-500 bg-black/70 text-green-500 hover:bg-green-500/20 aria-pressed:bg-green-500 aria-pressed:text-black"
            >
              {each}
            </button>
          ))}
        </fieldset>
        <p className="bg-black/70 px-1">画面を押すと玉が出ます</p>
      </div>
    </>
  );
}

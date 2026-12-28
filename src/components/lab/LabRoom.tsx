"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import type { Lab } from "./room/createLab";
import { WORKS, type WorkId, workPath } from "./works";

type State = "loading" | "ready" | "unavailable";

export function LabRoom() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const labRef = useRef<Lab | null>(null);
  const entering = useRef(false);
  const [state, setState] = useState<State>("loading");

  const enter = useCallback(
    async (id: WorkId) => {
      if (entering.current) return;
      entering.current = true;
      await labRef.current?.enter(id);
      router.push(workPath(id));
    },
    [router],
  );

  useEffect(() => {
    const [container, tip, veil] = [containerRef.current, tipRef.current, veilRef.current];
    if (!container || !tip || !veil) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function open(container: HTMLElement, tip: HTMLElement, veil: HTMLElement) {
      try {
        const { createLab } = await import("./room/createLab");
        signal.throwIfAborted();
        const lab = await createLab({ container, tip, veil, signal, onPick: enter });
        if (signal.aborted) {
          lab.dispose();
          return;
        }
        labRef.current = lab;
        setState("ready");
      } catch (error) {
        if (signal.aborted) return;
        console.error("The lab could not be opened", error);
        setState("unavailable");
      }
    }
    void open(container, tip, veil);
    return () => {
      controller.abort();
      labRef.current?.dispose();
      labRef.current = null;
    };
  }, [enter]);

  const onLink = (event: MouseEvent, id: WorkId) => {
    if (!labRef.current || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void enter(id);
  };

  return (
    <main className="lab-page" data-state={state}>
      <div className="lab-room" ref={containerRef}>
        {state === "loading" && <output className="lab-loading">モニターをつけています…</output>}
      </div>
      <header className="lab-header">
        <Link href="/">
          <ArrowLeft size={14} aria-hidden="true" /> デスクトップ
        </Link>
        <h1>ラボ</h1>
        <p>過去に作ったデザインを置いています。</p>
      </header>
      <nav className="lab-works" aria-label="過去のデザイン">
        {WORKS.map(({ id, name, date }) => (
          <Link
            key={id}
            href={workPath(id)}
            onClick={(event) => onLink(event, id)}
            onPointerEnter={() => labRef.current?.highlight(id)}
            onPointerLeave={() => labRef.current?.highlight(null)}
            onFocus={() => labRef.current?.highlight(id)}
            onBlur={() => labRef.current?.highlight(null)}
          >
            {state === "unavailable" && <img src={`/assets/lab/${id}-still.webp`} alt="" />}
            <span>{name}</span>
            <small>{date}</small>
          </Link>
        ))}
      </nav>
      <div className="lab-tip" ref={tipRef} hidden />
      <div className="lab-veil" ref={veilRef} />
    </main>
  );
}

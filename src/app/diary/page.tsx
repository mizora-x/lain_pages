"use client";

import Link from "next/link";
import { Component, Suspense, use, useEffect, useState } from "react";
import DiaryCard from "@/components/diary/DiaryCard";
import PhotoLightbox from "@/components/diary/PhotoLightbox";
import { Button } from "@/components/ui/button";
import { type DiaryEntry, mockEntries } from "@/data/diary";

const DIARY_API_BASE = process.env.NEXT_PUBLIC_DIARY_API ?? "https://api.mizora.dev";

async function fetchEntries(): Promise<DiaryEntry[]> {
  if (process.env.NODE_ENV === "development") return mockEntries;
  const res = await fetch(`${DIARY_API_BASE}/api/diary`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<DiaryEntry[]>;
}

interface ErrorBoundaryProps {
  onRetry: () => void;
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  error: Error | null;
}

class DiaryErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="text-center my-8">
          <p className="text-red-300/80 text-sm">! connection error: {this.state.error.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ error: null });
              this.props.onRetry();
            }}
            className="mt-2 text-stone-200 underline text-sm"
          >
            retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function DiaryLoading() {
  return (
    <div className="flex items-center justify-center py-32">
      <p className="text-stone-300/60 text-sm tracking-[0.5em] animate-pulse">loading...</p>
    </div>
  );
}

function DiaryGrid({
  promise,
  onPhotoClick,
}: {
  promise: Promise<DiaryEntry[]>;
  onPhotoClick: (entry: DiaryEntry, photoIndex: number) => void;
}) {
  const entries = use(promise);
  const totalPhotos = entries.reduce((sum, e) => sum + e.photos.length, 0);
  const years = entries.map((entry) => entry.date.slice(0, 4)).sort();
  const period = years[0] === years.at(-1) ? years[0] : `${years[0]}–${years.at(-1)}`;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-14 [text-shadow:0_1px_4px_#000]">
        <h1 className="text-4xl md:text-5xl leading-tight text-[#f7ecd2]">写真日記</h1>
        {entries.length > 0 && (
          <p className="text-sm text-stone-100">
            {period}年 ・ {entries.length}日 ・ 写真{totalPhotos}枚
          </p>
        )}
      </header>

      {entries.length === 0 ? (
        <p className="text-center text-stone-300 mt-20 text-2xl tracking-widest">no entries yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-12 gap-y-20">
          {entries.map((entry, i) => (
            <DiaryCard key={entry.id} entry={entry} index={i} onPhotoClick={onPhotoClick} />
          ))}
        </div>
      )}
    </>
  );
}

export default function DiaryPage() {
  // Lazy-inits would run fetchEntries during the static-export prerender pass,
  // making the production build depend on a live API call. Fetch in an
  // effect instead, which only ever runs client-side after mount.
  const [promise, setPromise] = useState<Promise<DiaryEntry[]> | null>(null);
  useEffect(() => {
    setPromise((current) => current ?? fetchEntries());
  }, []);
  const [lightbox, setLightbox] = useState<{ entry: DiaryEntry; photoIndex: number } | null>(null);

  const handlePhotoClick = (entry: DiaryEntry, photoIndex: number) => {
    setLightbox({ entry, photoIndex });
  };

  return (
    <div
      className="relative min-h-screen p-2 sm:p-3 md:p-4 overflow-x-hidden"
      style={{
        fontFamily: "var(--font-dot-gothic), sans-serif",
        backgroundColor: "#3a2418",
        backgroundImage: `
          url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='80'><filter id='w'><feTurbulence type='fractalNoise' baseFrequency='0.04 0.8' numOctaves='3' seed='5'/><feColorMatrix values='0 0 0 0 0.20  0 0 0 0 0.10  0 0 0 0 0.04  0 0 0 0.7 0'/></filter><rect width='320' height='80' filter='url(%23w)'/></svg>")
        `,
        backgroundSize: "320px 80px",
        backgroundRepeat: "repeat",
      }}
    >
      <div className="fixed top-6 left-6 md:top-8 md:left-8 z-30">
        <Button
          asChild
          variant="outline"
          className="border-stone-800/50 text-stone-800 hover:bg-stone-800 hover:text-amber-50 tracking-widest bg-[#ede1c8] shadow-[2px_4px_8px_rgba(0,0,0,0.45)]"
        >
          <Link href="/">← RETURN</Link>
        </Button>
      </div>

      <div
        className="relative min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-1.5rem)] md:min-h-[calc(100vh-2rem)] text-stone-100 overflow-hidden"
        style={{
          backgroundColor: "#4a3320",
          backgroundImage: `url("/diary/cork.jpg")`,
          backgroundSize: "1024px 492px",
          backgroundRepeat: "repeat",
          boxShadow:
            "inset 0 0 0 1px rgba(0,0,0,0.55), inset 0 0 30px rgba(0,0,0,0.55), inset 0 10px 20px rgba(0,0,0,0.4), 0 4px 16px rgba(0,0,0,0.55)",
        }}
      >
        <div
          className="absolute left-0 right-0 top-6 w-full h-32 pointer-events-none z-1"
          aria-hidden
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 w-full h-full"
            viewBox="0 0 1000 128"
            preserveAspectRatio="none"
          >
            <path
              d="M 0 20 Q 500 100 1000 26"
              fill="none"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="2.4"
              transform="translate(1.5, 2.5)"
            />
            <path
              d="M 0 20 Q 500 100 1000 26"
              fill="none"
              stroke="#1a0e05"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          {[
            { xPct: 5, y: 28, dim: false },
            { xPct: 15, y: 41, dim: true },
            { xPct: 25, y: 51, dim: false },
            { xPct: 35, y: 57, dim: false },
            { xPct: 45, y: 61, dim: false },
            { xPct: 55, y: 61, dim: true },
            { xPct: 65, y: 59, dim: false },
            { xPct: 75, y: 53, dim: false },
            { xPct: 85, y: 44, dim: true },
            { xPct: 95, y: 32, dim: false },
          ].map((b) => (
            <div
              key={b.xPct}
              className="absolute"
              style={{
                left: `${b.xPct}%`,
                top: `${b.y}px`,
                transform: "translate(-50%, 0)",
              }}
            >
              <svg
                aria-hidden="true"
                width="36"
                height="40"
                viewBox="0 0 36 40"
                style={{ overflow: "visible" }}
              >
                <line x1="18" y1="0" x2="18" y2="6" stroke="#1a0e05" strokeWidth="1.2" />
                <circle
                  cx="18"
                  cy="20"
                  r="15"
                  fill="#ffd06b"
                  opacity={b.dim ? 0.18 : 0.38}
                  style={{ filter: "blur(5px)" }}
                />
                <circle
                  cx="18"
                  cy="20"
                  r="7"
                  fill="#ffe49b"
                  opacity={b.dim ? 0.4 : 0.7}
                  style={{ filter: "blur(1.8px)" }}
                />
                <ellipse
                  cx="18"
                  cy="20"
                  rx="3.5"
                  ry="4.8"
                  fill={b.dim ? "#e8c280" : "#fff2b8"}
                  stroke="#b8691f"
                  strokeWidth="0.4"
                  opacity={b.dim ? 0.75 : 1}
                />
                <ellipse
                  cx="17"
                  cy="18.4"
                  rx="1.1"
                  ry="1.8"
                  fill="#fffce0"
                  opacity={b.dim ? 0.75 : 1}
                />
              </svg>
            </div>
          ))}
          <div
            className="absolute w-2 h-2 rounded-full bg-stone-950"
            style={{
              left: "0.4%",
              top: "18px",
              boxShadow: "inset 0.5px 0.5px 0 rgba(255,230,180,0.45)",
            }}
          />
          <div
            className="absolute w-2 h-2 rounded-full bg-stone-950"
            style={{
              right: "0.4%",
              top: "24px",
              boxShadow: "inset 0.5px 0.5px 0 rgba(255,230,180,0.45)",
            }}
          />
        </div>

        <main className="relative max-w-[110rem] mx-auto px-6 sm:px-10 md:px-14 pt-32 pb-28 z-2">
          <DiaryErrorBoundary onRetry={() => setPromise(fetchEntries())}>
            {promise ? (
              <Suspense fallback={<DiaryLoading />}>
                <DiaryGrid promise={promise} onPhotoClick={handlePhotoClick} />
              </Suspense>
            ) : (
              <DiaryLoading />
            )}
          </DiaryErrorBoundary>
        </main>
      </div>

      {lightbox && (
        <PhotoLightbox
          key={lightbox.entry.id}
          entry={lightbox.entry}
          initialPhotoIndex={lightbox.photoIndex}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}

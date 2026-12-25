"use client";

import { ArrowLeft, BookOpen, Shuffle } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { BookDrawer } from "@/components/reading/BookDrawer";
import { BookList } from "@/components/reading/BookList";
import {
  filterBooks,
  type ReadingFilter,
  type ReadingView,
  summarizeBooks,
} from "@/components/reading/model";
import {
  ReadingHeader,
  ReadingListCaption,
  ReadingToolbar,
} from "@/components/reading/ReadingChrome";
import { StudyCard } from "@/components/reading/StudyCard";
import { StudyRoom } from "@/components/reading/StudyRoom";
import { useBooks } from "@/components/reading/useBooks";
import type { Book } from "@/data/books";

function StudyHeader() {
  return (
    <header className="study-header">
      <Link href="/">
        <ArrowLeft size={14} aria-hidden="true" /> RETURN
      </Link>
      <h1>読書記録</h1>
      <p>読了は立てて、積読は積んで、読書中は机の上に。</p>
    </header>
  );
}

function ReadingBody({ books }: { books: Book[] }) {
  const [view, setView] = useState<ReadingView>("study");
  const [studyFailed, setStudyFailed] = useState(false);
  const [filter, setFilter] = useState<ReadingFilter>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const year = new Date().getFullYear();
  const summary = useMemo(() => summarizeBooks(books, year), [books, year]);
  const visible = useMemo(() => filterBooks(books, filter, query), [books, filter, query]);
  const selected = books.find((book) => book.id === selectedId);
  const isFiltered = filter !== "all" || query.trim() !== "";
  const close = useCallback(() => setSelectedId(null), []);
  const step = useCallback(
    (delta: number) =>
      setSelectedId((id) => {
        const list = visible.length ? visible : books;
        const at = list.findIndex((book) => book.id === id);
        return list[(at + delta + list.length) % list.length]?.id ?? null;
      }),
    [visible, books],
  );
  const pickRandom = () => {
    const book = visible[Math.floor(Math.random() * visible.length)];
    if (book) setSelectedId(book.id);
  };
  const showList = useCallback(() => {
    setStudyFailed(true);
    setView("list");
  }, []);
  const toolbar = (
    <ReadingToolbar
      filter={filter}
      onFilter={setFilter}
      query={query}
      onQuery={setQuery}
      view={view}
      onView={(next) => {
        setSelectedId(null);
        setView(next);
      }}
      counts={summary.counts}
    />
  );

  if (view === "study") {
    return (
      <main className="study-page" data-holding={selected !== undefined}>
        <StudyRoom
          books={books}
          matches={visible}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onUnavailable={showList}
        />
        <StudyHeader />
        {visible.length === 0 && (
          <output className="study-empty">
            {isFiltered ? "該当する本がありません" : "登録された本がありません"}
          </output>
        )}
        {selected && <StudyCard book={selected} onStep={step} onClose={close} />}
        <div className="study-controls">
          {toolbar}
          <button
            type="button"
            className="reading-random"
            disabled={visible.length === 0}
            onClick={pickRandom}
          >
            <Shuffle size={15} aria-hidden="true" />
            偶然の一冊
          </button>
        </div>
      </main>
    );
  }

  return (
    <ListPage>
      <ReadingHeader summary={summary} year={year} />
      {toolbar}
      <section aria-label="本のコレクション" className="reading-collection">
        {studyFailed && (
          <p className="reading-notice" role="status">
            このブラウザーでは3Dの書斎を表示できないため、一覧で表示しています。
          </p>
        )}
        <ReadingListCaption count={visible.length} onRandom={pickRandom} />
        {visible.length === 0 ? (
          <div className="reading-empty">
            <BookOpen size={36} strokeWidth={1} aria-hidden="true" />
            <h2>{isFiltered ? "該当する本がありません" : "登録された本がありません"}</h2>
            {isFiltered && <p>検索語や絞り込み条件を変更してください。</p>}
            {isFiltered && (
              <button
                type="button"
                className="reading-random"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
              >
                すべての本に戻る
              </button>
            )}
          </div>
        ) : (
          <BookList books={visible} onOpen={setSelectedId} />
        )}
        <p className="reading-colophon">本を選ぶと詳細を表示します</p>
      </section>
      {selected && <BookDrawer key={selected.id} book={selected} onClose={close} />}
    </ListPage>
  );
}

function ListPage({ children }: { children: React.ReactNode }) {
  return (
    <main className="reading-page">
      <div className="reading-container">
        <nav className="reading-navigation" aria-label="ページナビゲーション">
          <Link href="/">
            <ArrowLeft size={14} aria-hidden="true" /> RETURN
          </Link>
          <span>THE READING ROOM / 読書室</span>
        </nav>
        {children}
      </div>
    </main>
  );
}

export default function ReadingPage() {
  const { state, retry } = useBooks();
  if (state.status === "ready") return <ReadingBody books={state.books} />;
  if (state.status === "loading") {
    return (
      <main className="study-page">
        <output className="study-loading">書斎の灯りをつけています…</output>
        <StudyHeader />
      </main>
    );
  }
  return (
    <ListPage>
      <div className="reading-empty" role="alert">
        <h1>本棚につながりませんでした</h1>
        <p>{state.message}</p>
        <button type="button" className="reading-random" onClick={retry}>
          もう一度ひらく
        </button>
      </div>
    </ListPage>
  );
}

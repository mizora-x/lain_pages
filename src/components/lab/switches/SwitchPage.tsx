"use client";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef } from "react";
import "./switch.css";

const SWITCHES = {
  daybreak: {
    number: "062",
    title: "Daybreak Switch.",
    caption: "Drag a jelly-glass knob across a small pixel room and pull the morning in behind it.",
    label: "Daybreak switch, night to morning",
    readings: [
      ["Clock", "02:00"],
      ["Light", "Night"],
      ["Music", "Crickets"],
    ],
    colors: { "--bg": "rgb(27,26,56)", "--fg": "rgb(236,232,250)" },
    load: () => import("./daybreak"),
  },
  thaw: {
    number: "063",
    title: "Thaw Switch.",
    caption: "Drag a drop of glass across a snowed-in hollow and let spring run in behind it.",
    label: "Thaw switch, winter to spring",
    readings: [
      ["Temp", "−12°C"],
      ["Season", "Deep winter"],
      ["Music", "Wind"],
    ],
    colors: { "--bg": "rgb(22,34,50)", "--fg": "rgb(230,240,250)" },
    load: () => import("./thaw"),
  },
};

/** The page around a switch. Its engine draws the canvas and updates the readings and colours. */
export default function SwitchPage({ id }: { id: keyof typeof SWITCHES }) {
  const { number, title, caption, label, readings, colors } = SWITCHES[id];
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    SWITCHES[id]
      .load()
      .then(({ start }) => {
        if (!left && rootRef.current) stop = start(rootRef.current);
      })
      .catch((error) => console.error("The switch could not be started", error));
    return () => {
      left = true;
      stop?.();
    };
  }, [id]);

  return (
    <main className="sw-page" lang="en" ref={rootRef} style={colors as CSSProperties}>
      <Link className="sw-back" href="/lab/" lang="ja">
        ← ラボへ戻る
      </Link>
      <header>
        <p className="sw-kicker">Material Studies / No. {number} · WebGL + Web Audio</p>
        <h1>{title}</h1>
        <p className="sw-caption">{caption}</p>
      </header>
      <div className="sw-stage">
        <canvas
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
        />
      </div>
      <dl>
        {readings.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <footer>
        <p className="sw-hint">Drag the knob or the track · tap to flip · ← → Home End Space</p>
        <button type="button" aria-pressed="false">
          Sound off
        </button>
      </footer>
    </main>
  );
}

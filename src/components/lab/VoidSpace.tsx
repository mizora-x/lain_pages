"use client";

import { useEffect, useRef, useState } from "react";
import { ReturnLink } from "./ReturnLink";

export default function VoidSpace() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let stop = () => {};
    let gone = false;

    async function open(container: HTMLElement) {
      const [THREE, { createVoidScene }] = await Promise.all([
        import("three"),
        import("./voidScene"),
      ]);
      if (gone) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true });
      const space = createVoidScene();
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const pointer = { x: 0, y: 0 };
      let frame = 0;
      let last = performance.now();
      const draw = (dt: number) => {
        space.step(dt, pointer);
        renderer.render(space.scene, space.camera);
      };
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        draw(Math.min(0.05, (now - last) / 1000));
        last = now;
      };
      const resize = () => {
        const [w, h] = [container.clientWidth, container.clientHeight];
        space.camera.aspect = w / Math.max(1, h);
        space.camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(w, h);
        draw(0);
      };
      const onMove = (event: PointerEvent) => {
        pointer.x = event.clientX / innerWidth - 0.5;
        pointer.y = event.clientY / innerHeight - 0.5;
      };
      container.append(renderer.domElement);
      const observer = new ResizeObserver(resize);
      observer.observe(container);
      if (!calm) {
        addEventListener("pointermove", onMove);
        frame = requestAnimationFrame(tick);
      }
      stop = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        removeEventListener("pointermove", onMove);
        space.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    }
    open(container).catch((error) => {
      console.error("VOID could not be drawn", error);
      if (!gone) setFailed(true);
    });
    return () => {
      gone = true;
      stop();
    };
  }, []);

  return (
    <>
      <div ref={containerRef} className="absolute inset-0" />
      {failed && (
        <p className="absolute inset-0 grid place-items-center text-green-400">
          このブラウザでは表示できませんでした。
        </p>
      )}
      <ReturnLink>RETURN_TO_REALITY</ReturnLink>
      <div className="absolute bottom-8 left-8 right-8 z-50 pointer-events-none text-right">
        <h1 className="text-2xl sm:text-4xl font-bold text-green-500 opacity-50 tracking-[0.5em] sm:tracking-[1em]">
          THE_WIRED
        </h1>
        <p className="text-green-400 text-sm mt-2 opacity-70">Connecting to layer 01...</p>
      </div>
    </>
  );
}

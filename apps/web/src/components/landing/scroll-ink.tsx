"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { THREAD_TIP } from "./thread";

/**
 * Satz, der sich beim Scrollen Wort für Wort mit Tinte füllt – im Takt des Fadens daneben.
 * Ohne JavaScript und bei reduzierter Bewegung steht der ganze Satz von Anfang an in voller Farbe
 * (`--ink-p` ist dann 1); die Deckkraft je Wort rechnet CSS aus `--ink-p` und dem Wortindex.
 */
export function ScrollInk({ lines, className }: { lines: string[]; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const words = lines.map((l) => l.split(" "));
  const total = words.reduce((n, l) => n + l.length, 0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector("[data-reduce-motion]")) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = (window.innerHeight * THREAD_TIP - r.top) / (r.height || 1);
      el.style.setProperty("--ink-p", String(Math.min(1, Math.max(0, p))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  let i = 0;
  return (
    <span ref={ref} className={cn("scroll-ink", className)} style={{ "--ink-n": total } as CSSProperties}>
      {words.map((line, l) => (
        <span key={l} className="block">
          {line.map((w, n) => (
            <span key={n} style={{ "--ink-i": i++ } as CSSProperties}>
              {w}
              {n < line.length - 1 ? " " : ""}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}

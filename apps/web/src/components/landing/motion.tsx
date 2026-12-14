"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Bewegung nur, wenn weder das System noch die Werkuno-Einstellung sie reduziert. */
function motionAllowed() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.querySelector("[data-reduce-motion]");
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Zählt eine Kennzahl beim ersten Erscheinen hoch. Der Endwert steht serverseitig im HTML
 * und für Screenreader immer fest; die Animation ist rein visuell (tabellarische Ziffern → kein Springen).
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const fmt = (n: number) => new Intl.NumberFormat("de-CH").format(n);
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || value <= 0 || !motionAllowed() || !("IntersectionObserver" in window)) return;
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const dur = Math.min(1600, 700 + value * 8);
        const tick = (t: number) => {
          const p = Math.min(1, (t - start) / dur);
          setShown(Math.round(value * (1 - Math.pow(1 - p, 4))));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  return (
    <span ref={ref} className={cn("num", className)}>
      <span aria-hidden>{fmt(shown)}</span>
      <span className="sr-only">{fmt(value)}</span>
    </span>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

/** 1×1 transparent: unter md lädt der Browser kein Hero-Bild (dort zeigt die Startseite den Willkommensbildschirm) */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

export type FilmImage = { src: string; width: number };

function srcSet(images: FilmImage[]) {
  return images.map((i) => `${i.src} ${i.width}w`).join(", ");
}

/**
 * Film im Kopf der Startseite: Auf der Werkbank zieht sich der Faden von der Spule zu Hammer, Garn, Schere und
 * Setzling – einmal, dann bleibt das Schlussbild stehen.
 *
 * Drei Ebenen: unten das Anfangsbild (solange der Film lädt), darüber der Film, zuoberst das Schlussbild in voller
 * Auflösung, das nach dem Ende eingeblendet wird. Bei reduzierter Bewegung steht gleich das Schlussbild, der Film
 * startet gar nicht. Der Film lädt erst im Browser und nur, wenn er auch läuft: ab md, ohne Datensparmodus.
 * Anhalten und Wiederholen über den Knopf (WCAG 2.2.2).
 */
export function HeroFilm({
  start,
  end,
  sources,
  label,
  className,
}: {
  start: FilmImage[];
  end: FilmImage[];
  sources: { src: string; type: string }[];
  label: string;
  className?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"still" | "playing" | "paused" | "ended">("still");
  const [shown, setShown] = useState(false);
  // Schlussbild: erst laden, wenn der Film läuft; einblenden, sobald es da ist und der Film zu Ende ist
  const [wantEnd, setWantEnd] = useState(false);
  const [endReady, setEndReady] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector("[data-reduce-motion]");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    if (reduced) {
      // Werkuno-Einstellung „Bewegung reduzieren“ ohne Systemeinstellung: Schlussbild statt Film
      setWantEnd(true);
      setState("ended");
      return;
    }
    if (saveData) return;
    v.play().catch(() => {});
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (state === "playing") {
      v.pause();
      return;
    }
    if (state === "ended") v.currentTime = 0;
    v.play().catch(() => {});
  };

  const action = state === "playing" ? "Film anhalten" : state === "ended" ? "Film noch einmal abspielen" : "Film abspielen";
  const Icon = state === "playing" ? Pause : state === "ended" ? RotateCcw : Play;

  return (
    <div className={cn("absolute inset-0", className)}>
      <div role="img" aria-label={label} className="absolute inset-0">
        <picture>
          <source media="(min-width: 768px) and (prefers-reduced-motion: reduce)" srcSet={srcSet(end)} sizes="100vw" />
          <source media="(min-width: 768px)" srcSet={srcSet(start)} sizes="100vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BLANK} alt="" fetchPriority="high" decoding="async" className="hero-media" />
        </picture>
        <video
          ref={video}
          muted
          playsInline
          preload="none"
          tabIndex={-1}
          aria-hidden
          onPlaying={() => {
            setShown(true);
            setWantEnd(true);
            setState("playing");
          }}
          onPause={() => setState((s) => (s === "ended" ? s : "paused"))}
          onEnded={() => setState("ended")}
          className={cn("hero-media transition-opacity duration-500", shown ? "opacity-100" : "opacity-0")}
        >
          {sources.map((s) => (
            <source key={s.src} src={s.src} type={s.type} />
          ))}
        </video>
        {/* Ohne JavaScript läuft kein Film: dann steht das Schlussbild, auf dem der Faden schon gezogen ist */}
        <noscript>
          <picture>
            <source media="(min-width: 768px)" srcSet={srcSet(end)} sizes="100vw" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BLANK} alt="" className="hero-media" />
          </picture>
        </noscript>
        {wantEnd && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            srcSet={srcSet(end)}
            sizes="100vw"
            alt=""
            decoding="async"
            onLoad={() => setEndReady(true)}
            className={cn("hero-media transition-opacity duration-700", state === "ended" && endReady ? "opacity-100" : "opacity-0")}
          />
        )}
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label={action}
        title={action}
        className="hero-film-toggle absolute bottom-6 left-5 z-20 grid size-10 place-items-center rounded-full border border-white/30 text-white transition-colors hover:border-white/60 hover:bg-white/10 focus-visible:outline-white motion-reduce:hidden sm:left-8"
      >
        <Icon size={15} aria-hidden />
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { FilmImage } from "./hero-film";
import { THREAD_TIP } from "./thread";

/** 1×1 transparent: unter md lädt der Browser kein Bild der Desktop-Startseite */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
/** Seitenverhältnis der Bilder und des Films */
const RATIO = 16 / 9;
/** Bis zu diesem Anteil der Bildhöhe hängt der Faden senkrecht herab, dort berührt er die Tischplatte */
const LANDING = 0.853;
/** Das Bild füllt den Abschnitt (cover) – unter 1200 px Fensterbreite ist es breiter als das Fenster */
const SIZES = "(min-width: 1200px) 100vw, 1200px";

function srcSet(images: FilmImage[]) {
  return images.map((i) => `${i.src} ${i.width}w`).join(", ");
}

/**
 * Schlussbild der Startseite: Der gezeichnete Faden (thread.tsx) endet an der Oberkante dieses Bildes genau dort, wo
 * im Foto der echte Faden von oben hereinhängt – die Linie wird zur Schnur.
 *
 * Ab lg, mit Bewegung: Unten liegt die leere Werkbank. Darüber der herabhängende Faden als freigestelltes Bild, das
 * nur bis zur „Nadel“ sichtbar ist – er wächst also beim Scrollen im selben Takt wie die gezeichnete Linie. Erreicht
 * er die Tischplatte, läuft der Film einmal: Der Faden zieht sich über den Tisch zur Spule. Danach steht das
 * Schlussbild in voller Auflösung. Scrollt jemand wieder über den Abschnitt hinaus nach oben, beginnt alles von vorn.
 *
 * Unter lg (kein gezeichneter Faden), bei reduzierter Bewegung und ohne JavaScript steht gleich das Schlussbild.
 * Der Film dauert fünf Sekunden und läuft nicht in Schleife – er braucht deshalb keinen Anhalten-Knopf (WCAG 2.2.2).
 */
export function ClosingScene({
  empty,
  thread,
  end,
  sources,
  label,
  className,
}: {
  /** leere Werkbank */
  empty: FilmImage[];
  /** nur der herabhängende Faden, sonst durchsichtig */
  thread: FilmImage[];
  /** Faden hängt herab und führt über den Tisch zur Spule */
  end: FilmImage[];
  sources: { src: string; type: string }[];
  label: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const hang = useRef<HTMLImageElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"waiting" | "playing" | "ended">("waiting");
  const [shown, setShown] = useState(false);
  // Schlussbild: erst laden, wenn es gebraucht wird; einblenden, sobald es da ist und der Film zu Ende ist
  const [wantEnd, setWantEnd] = useState(false);
  const [endReady, setEndReady] = useState(false);

  useEffect(() => {
    const el = root.current;
    const v = video.current;
    if (!el || !v) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    let live = false; // Faden wächst mit dem Scrollen
    let started = false;
    let primed = false;
    let frame = 0;

    const finish = () => {
      setWantEnd(true);
      setState("ended");
    };

    const reset = () => {
      if (!started) return;
      started = false;
      v.pause();
      try {
        v.currentTime = 0;
      } catch {
        // noch keine Metadaten: nichts zurückzuspulen
      }
      setShown(false);
      setState("waiting");
    };

    const start = () => {
      if (started) return;
      started = true;
      // Datensparmodus: kein Film, das Schlussbild blendet ein
      if (saveData) finish();
      else
        v.play().catch(() => {
          // Abgebrochen, weil inzwischen zurückgescrollt wurde: nichts tun. Sonst (Film nicht abspielbar): Schlussbild.
          if (started) finish();
        });
    };

    const update = () => {
      frame = 0;
      if (!live) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Kurz vor dem Seitenende reicht die Nadel bis zum unteren Fensterrand – so kommt der Faden auch in sehr
      // hohen Fenstern an, in denen sich die Tischplatte nicht bis zur Nadel hochscrollen lässt.
      const rest = document.documentElement.scrollHeight - window.scrollY - vh;
      const reach = THREAD_TIP + (1 - THREAD_TIP) * Math.min(1, Math.max(0, 1 - rest / (vh * 0.3)));
      const tip = vh * reach - r.top;
      // Das Bild sitzt unten bündig und füllt den Abschnitt: Höhe der Tischberührung in Abschnittskoordinaten
      const landing = r.height - Math.max(r.height, r.width / RATIO) * (1 - LANDING);
      if (hang.current) hang.current.style.clipPath = `inset(0 0 ${Math.max(0, r.height - Math.max(0, tip)).toFixed(1)}px 0)`;
      if (!primed && !saveData && r.top < vh * 2.5) {
        // Film vorladen, kurz bevor der Faden ankommt
        primed = true;
        v.preload = "auto";
        v.load();
      }
      if (tip < 0) reset();
      else if (tip >= landing) start();
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const apply = () => {
      const reduced = reducedQuery.matches || !!document.querySelector("[data-reduce-motion]");
      live = wide.matches && !reduced;
      if (live) {
        update();
        return;
      }
      // Kein gezeichneter Faden oder keine Bewegung: Das Bild zeigt den fertigen Zustand. Unter lg und mit der
      // Systemeinstellung liefert ihn schon <picture>; mit der Werkuno-Einstellung blendet das Schlussbild ein.
      started = false;
      v.pause();
      setShown(false);
      if (wide.matches && reduced && !reducedQuery.matches) finish();
      else setState("waiting");
    };

    apply();
    wide.addEventListener("change", apply);
    reducedQuery.addEventListener("change", apply);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      wide.removeEventListener("change", apply);
      reducedQuery.removeEventListener("change", apply);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={root} role="img" aria-label={label} className={cn("absolute inset-0 -z-10", className)}>
      <picture>
        <source media="(min-width: 768px) and (prefers-reduced-motion: reduce)" srcSet={srcSet(end)} sizes={SIZES} />
        <source media="(min-width: 1024px)" srcSet={srcSet(empty)} sizes={SIZES} />
        <source media="(min-width: 768px)" srcSet={srcSet(end)} sizes={SIZES} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={BLANK} alt="" loading="lazy" decoding="async" className="closing-media" />
      </picture>
      <picture>
        <source media="(min-width: 1024px) and (prefers-reduced-motion: no-preference)" srcSet={srcSet(thread)} sizes={SIZES} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={hang} src={BLANK} alt="" loading="lazy" decoding="async" className="closing-media closing-thread" />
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
        onEnded={() => setState("ended")}
        className={cn("closing-media transition-opacity duration-500", shown ? "opacity-100" : "opacity-0")}
      >
        {sources.map((s) => (
          <source key={s.src} src={s.src} type={s.type} />
        ))}
      </video>
      {/* Ohne JavaScript wächst kein Faden und läuft kein Film: dann steht das Schlussbild */}
      <noscript>
        <picture>
          <source media="(min-width: 768px)" srcSet={srcSet(end)} sizes={SIZES} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BLANK} alt="" className="closing-media" />
        </picture>
      </noscript>
      {wantEnd && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          srcSet={srcSet(end)}
          sizes={SIZES}
          alt=""
          decoding="async"
          onLoad={() => setEndReady(true)}
          className={cn("closing-media transition-opacity duration-700", state === "ended" && endReady ? "opacity-100" : "opacity-0")}
        />
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { THREAD_TIP, ThreadAnchor } from "./thread";

export type Station = {
  key: string;
  /** Bereich in der Navigation, z. B. „Projekte“ */
  area: string;
  title: string;
  body: string;
  points: string[];
  /** Vorschau der App-Oberfläche */
  demo: ReactNode;
  /** Link in den Bereich (vom Server gerendert) */
  link: ReactNode;
  alt: string;
  poster: string;
  posterLarge: string;
  clip: { src: string; type: string }[];
};

/**
 * Die vier Stationen am Faden. Ab lg steht rechts eine Bühne (sticky), deren Film mit der Station wechselt, an der
 * der Faden gerade angekommen ist; links scrollen die Texte. Unter lg zeigt jede Station ihr eigenes Standbild.
 *
 * Es läuft immer nur der Film der aktiven Station – und nur, solange die Bühne sichtbar ist, Bewegung erlaubt ist
 * und niemand angehalten hat.
 */
export function Stations({ items }: { items: Station[] }) {
  const list = useRef<HTMLOListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const clips = useRef<(HTMLVideoElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [motion, setMotion] = useState(false);
  const [paused, setPaused] = useState(false);

  // Aktiv ist die letzte Station, deren Knoten der Faden schon erreicht hat
  useEffect(() => {
    const marks = Array.from(list.current?.querySelectorAll<HTMLElement>("[data-thread-knot]") ?? []);
    if (!marks.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * THREAD_TIP;
      let i = 0;
      marks.forEach((m, n) => {
        if (m.getClientRects().length && m.getBoundingClientRect().top <= line) i = n;
      });
      setActive(i);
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

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector("[data-reduce-motion]");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setMotion(!reduced && !saveData);
    const el = stage.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { rootMargin: "10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const playing = motion && inView && !paused;
  useEffect(() => {
    clips.current.forEach((v, i) => {
      if (!v) return;
      if (playing && i === active) v.play().catch(() => {});
      else v.pause();
    });
  }, [active, playing]);

  return (
    <div className="relative z-10 mx-auto grid max-w-[1240px] px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)]">
      <ol ref={list} className="lg:pb-[14svh]">
        {items.map((s, i) => (
          <li key={s.key} id={`station-${s.key}`} className="relative scroll-mt-24 py-12 first:pt-0 lg:flex lg:min-h-[88svh] lg:flex-col lg:justify-center lg:py-[8svh] lg:first:pt-[8svh]">
            {/* Unter lg: eigenes Standbild je Station */}
            <div className="mb-7 overflow-hidden rounded-[24px] bg-ink lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.poster} alt={s.alt} width={900} height={1200} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
            </div>
            <div className="relative">
              {/* Knoten auf der Schiene rechts neben dem Text, auf Höhe der Überschrift */}
              <ThreadAnchor knot className="-right-12 top-[2.6rem] hidden lg:block" />
              <p className="text-[14px] font-bold text-moss-ink">
                <span className="num text-muted">{i + 1} / {items.length}</span>
                <span className="mx-2 inline-block h-3 w-px translate-y-px bg-line-strong" aria-hidden />
                {s.area}
              </p>
              <h3 className="display mt-3 max-w-[16ch] text-[clamp(1.9rem,1.35rem+2vw,3rem)] leading-[1.04] tracking-[-0.035em] text-ink">{s.title}</h3>
            </div>
            <p className="mt-5 max-w-[34rem] text-body-lg text-ink-2">{s.body}</p>
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
              {s.points.map((pt) => (
                <li key={pt} className="relative pl-4 text-[14px] font-medium text-ink-2 before:absolute before:left-0 before:top-[0.6em] before:h-[2px] before:w-2.5 before:rounded-full before:bg-moss">
                  {pt}
                </li>
              ))}
            </ul>
            <div className="mt-8 max-w-[34rem]">{s.demo}</div>
            <div className="mt-6">{s.link}</div>
          </li>
        ))}
      </ol>

      {/* Schiene: hier läuft der Faden von Knoten zu Knoten */}
      <div aria-hidden className="hidden lg:block" />

      <div className="hidden lg:block">
        <div ref={stage} className="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
          <div className="relative aspect-[3/4] max-h-[calc(100svh-8.5rem)] w-full overflow-hidden rounded-[28px] bg-ink">
            {items.map((s, i) => (
              <div key={s.key} data-on={i === active ? "" : undefined} aria-hidden={i !== active} className="station-layer absolute inset-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.poster} srcSet={`${s.poster} 900w, ${s.posterLarge} 1350w`} sizes="(min-width: 1280px) 470px, 40vw" alt={s.alt} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                <video
                  ref={(el) => {
                    clips.current[i] = el;
                  }}
                  muted
                  loop
                  playsInline
                  preload="none"
                  tabIndex={-1}
                  aria-hidden
                  className="absolute inset-0 size-full object-cover"
                >
                  {s.clip.map((c) => (
                    <source key={c.src} src={c.src} type={c.type} />
                  ))}
                </video>
              </div>
            ))}
            {motion && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-pressed={paused}
                aria-label={paused ? "Filme abspielen" : "Filme anhalten"}
                title={paused ? "Filme abspielen" : "Filme anhalten"}
                className="absolute bottom-4 right-4 grid size-9 place-items-center rounded-full bg-ink/70 text-white transition-colors hover:bg-ink focus-visible:outline-white"
              >
                {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

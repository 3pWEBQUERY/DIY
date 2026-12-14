"use client";

import { useEffect, useLayoutEffect } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Farbe der Kopfzeile auf der Startseite. Sie richtet sich nach dem Abschnitt, der unmittelbar unter ihrer Unterkante
 * liegt: über einem dunklen Abschnitt (`[data-film]` oder `[data-header-dark]`) ist sie dunkel („dark“), sonst hell wie
 * überall („page“). Solange der Film oben bündig unter ihr liegt, ist sie durchsichtig („top“).
 * Der Server liefert „top“ aus – das stimmt beim ersten Aufruf; nach dem Neuladen mitten in der Seite stellt dieser
 * Effekt vor dem ersten Bild um. Ohne JavaScript schaltet <noscript> in MarketingHeader auf die helle Kopfzeile.
 */
export function HeaderTone({ header }: { header: string }) {
  useIsoLayoutEffect(() => {
    const el = document.getElementById(header);
    if (!el) return;
    const film = document.querySelector<HTMLElement>("[data-film]");
    const dark = Array.from(document.querySelectorAll<HTMLElement>("[data-film], [data-header-dark]"));
    // Ausgeblendete Abschnitte (unter md) haben keine Fläche und zählen nicht
    const box = (s: HTMLElement | null) => (s?.getClientRects().length ? s.getBoundingClientRect() : null);
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = el.getBoundingClientRect();
      const f = box(film);
      const under = dark.some((s) => {
        const r = box(s);
        return !!r && r.top <= bar.bottom && r.bottom > bar.bottom;
      });
      el.dataset.tone = !under ? "page" : f && f.bottom > bar.bottom && f.top >= bar.top - 4 ? "top" : "dark";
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
  }, [header]);
  return null;
}

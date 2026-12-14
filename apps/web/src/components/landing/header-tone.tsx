"use client";

import { useEffect, useLayoutEffect } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Farbe der Kopfzeile auf der Startseite: Solange der Film (`[data-film]`) oben bündig unter ihr liegt, ist sie
 * durchsichtig („top“); scrollt der Film unter ihr durch, wird sie dunkel („film“); danach hell wie überall („page“).
 * Der Server liefert „top“ aus – das stimmt beim ersten Aufruf; nach dem Neuladen mitten in der Seite stellt dieser
 * Effekt vor dem ersten Bild um. Ohne JavaScript schaltet <noscript> in MarketingHeader auf die helle Kopfzeile.
 */
export function HeaderTone({ header }: { header: string }) {
  useIsoLayoutEffect(() => {
    const el = document.getElementById(header);
    const film = document.querySelector<HTMLElement>("[data-film]");
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = el.getBoundingClientRect();
      const f = film?.getClientRects().length ? film.getBoundingClientRect() : null;
      el.dataset.tone = !f || f.bottom <= bar.bottom ? "page" : f.top >= bar.top - 4 ? "top" : "film";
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

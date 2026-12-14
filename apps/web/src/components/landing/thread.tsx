"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Der Projektfaden der Startseite: eine Naht, die beim Scrollen von Anker zu Anker gestochen wird.
 *
 * `ThreadAnchor` markiert Punkte im Layout (per CSS platziert, also an jede Breite angepasst). `Thread` liegt einmal
 * im gemeinsamen, relativ positionierten Rahmen, misst die Anker und legt je Gruppe eine Linie durch sie: zuerst die
 * gestrichelte Nahtlinie (Vorzeichnung), darüber den Faden – so weit, wie die Seite gescrollt ist.
 *
 * Reine Zierde: ohne JavaScript, unter `lg` und für Screenreader gibt es keinen Faden; der Inhalt steht für sich.
 * Bei reduzierter Bewegung ist der Faden von Anfang an ganz gezogen.
 */

/** Anteil der Fensterhöhe, bis zu dem der Faden reicht (die „Nadel“). Stationen schalten an derselben Linie. */
export const THREAD_TIP = 0.6;

const NS = "http://www.w3.org/2000/svg";

type Point = { x: number; y: number; knot: boolean };
type Segment = { thread: SVGPathElement; knots: { el: SVGCircleElement; at: number }[]; ys: Float32Array; total: number };

function motionAllowed() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.querySelector("[data-reduce-motion]");
}

/** Weiche Kurve durch alle Punkte: an jedem Punkt läuft der Faden senkrecht, dazwischen schwingt er aus. */
function pathThrough(points: Point[]) {
  let d = `M${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const k = (b.y - a.y) / 2;
    d += ` C${a.x.toFixed(1)} ${(a.y + k).toFixed(1)} ${b.x.toFixed(1)} ${(b.y - k).toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  }
  return d;
}

/** Lange gerade Strecken bekommen Zwischenpunkte mit leichtem Versatz – ein Faden liegt nie schnurgerade. */
function withSway(points: Point[]) {
  const out: Point[] = [points[0]!];
  let side = 1;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const dy = b.y - a.y;
    if (Math.abs(b.x - a.x) < 24 && dy > 260) {
      const n = Math.round(dy / 240);
      for (let j = 1; j < n; j++) {
        out.push({ x: a.x + ((b.x - a.x) * j) / n + side * 9, y: a.y + (dy * j) / n, knot: false });
        side = -side;
      }
    }
    out.push(b);
  }
  return out;
}

export function Thread({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    const root = svg?.parentElement;
    if (!svg || !root) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    const animate = motionAllowed();
    let segments: Segment[] = [];
    let frame = 0;

    /** Fadenlänge, bei der die Linie die Höhe `y` erreicht (die Linie läuft nur abwärts). */
    const lengthAt = (s: Segment, y: number) => {
      const { ys, total } = s;
      const last = ys.length - 1;
      if (y <= ys[0]!) return 0;
      if (y >= ys[last]!) return total;
      let lo = 0;
      let hi = last;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (ys[mid]! <= y) lo = mid;
        else hi = mid;
      }
      const span = ys[hi]! - ys[lo]! || 1;
      return ((lo + (y - ys[lo]!) / span) / last) * total;
    };

    const draw = () => {
      frame = 0;
      if (!segments.length) return;
      const tip = animate ? window.innerHeight * THREAD_TIP - root.getBoundingClientRect().top : Infinity;
      for (const s of segments) {
        const len = lengthAt(s, tip);
        s.thread.style.strokeDashoffset = String(s.total - len);
        for (const k of s.knots) k.el.toggleAttribute("data-on", len >= k.at - 1);
      }
    };

    const build = () => {
      svg.replaceChildren();
      segments = [];
      if (!wide.matches) return;
      const box = root.getBoundingClientRect();
      svg.setAttribute("width", String(box.width));
      svg.setAttribute("height", String(box.height));
      svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);

      const groups = new Map<string, Point[]>();
      for (const el of root.querySelectorAll<HTMLElement>("[data-thread]")) {
        const r = el.getBoundingClientRect();
        if (!el.getClientRects().length) continue; // ausgeblendeter Anker (z. B. unter lg)
        const name = el.dataset.thread || "main";
        const list = groups.get(name) ?? [];
        list.push({ x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, knot: el.dataset.threadKnot !== undefined });
        groups.set(name, list);
      }

      for (const [name, raw] of groups) {
        const anchors = raw.sort((a, b) => a.y - b.y);
        if (anchors.length < 2) continue;
        const d = pathThrough(withSway(anchors));
        const g = document.createElementNS(NS, "g");
        g.setAttribute("data-thread-group", name);

        const seam = document.createElementNS(NS, "path");
        seam.setAttribute("d", d);
        seam.setAttribute("class", "thread-seam");
        const thread = document.createElementNS(NS, "path");
        thread.setAttribute("d", d);
        thread.setAttribute("class", "thread-line");
        g.append(seam, thread);

        const total = thread.getTotalLength();
        const n = Math.max(2, Math.ceil(total / 6));
        const ys = new Float32Array(n + 1);
        for (let i = 0; i <= n; i++) ys[i] = thread.getPointAtLength((total * i) / n).y;
        thread.style.strokeDasharray = String(total);
        thread.style.strokeDashoffset = String(total);

        const segment: Segment = { thread, knots: [], ys, total };
        for (const p of anchors) {
          if (!p.knot) continue;
          const el = document.createElementNS(NS, "circle");
          el.setAttribute("cx", p.x.toFixed(1));
          el.setAttribute("cy", p.y.toFixed(1));
          el.setAttribute("r", "6");
          el.setAttribute("class", "thread-knot");
          g.append(el);
          segment.knots.push({ el, at: lengthAt(segment, p.y) });
        }
        svg.append(g);
        segments.push(segment);
      }
      draw();
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    build();
    // Höhe des Rahmens ändert sich, wenn Bilder nachladen, Antworten aufklappen oder das Fenster wächst
    const ro = new ResizeObserver(build);
    ro.observe(root);
    wide.addEventListener("change", build);
    if (animate) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ro.disconnect();
      wide.removeEventListener("change", build);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <svg ref={ref} aria-hidden focusable="false" className={cn("thread pointer-events-none absolute left-0 top-0 hidden overflow-visible lg:block", className)} />;
}

/**
 * Ankerpunkt für den Faden. Platzierung per `className` (z. B. `left-1/2 top-0`) im nächsten positionierten Element.
 * `knot` zeichnet an dieser Stelle einen Knoten, der sich füllt, sobald der Faden ihn erreicht.
 */
export function ThreadAnchor({ group = "main", knot, className }: { group?: string; knot?: boolean; className?: string }) {
  return <span aria-hidden data-thread={group} data-thread-knot={knot ? "" : undefined} className={cn("pointer-events-none absolute block size-px", className)} />;
}

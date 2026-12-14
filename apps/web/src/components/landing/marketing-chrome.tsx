import Link from "next/link";
import { Heart } from "lucide-react";
import { Wordmark } from "@/components/shell/wordmark";
import { LinkButton } from "@/components/ui/button";
import { BRAND } from "@/config/brand";
import { cn } from "@/lib/utils";
import { HeaderTone } from "./header-tone";
import { LEGAL_BRAND } from "@/config/legal";
import { listCategories } from "@werkraum/shared";

/**
 * Kopfzeile der Startseite. Mit `overFilm` liegt sie über dem Film im Kopf der Seite: oben durchsichtig mit weisser
 * Schrift, beim Scrollen über dem Film und über jedem weiteren dunklen Abschnitt dunkel, über hellen Abschnitten hell
 * (HeaderTone setzt `data-tone`, die Farben stehen in globals.css unter „.site-header“).
 */
export function MarketingHeader({ overFilm, className }: { overFilm?: boolean; className?: string }) {
  return (
    <header id="site-header" data-tone={overFilm ? "top" : "page"} className={cn("site-header sticky top-0 z-30", className)}>
      {overFilm && (
        <>
          <HeaderTone header="site-header" />
          <noscript>
            <style>{`.site-header{--bar-bg:var(--color-paper);--bar-line:var(--color-line);--bar-fg:var(--color-ink-2);--bar-fg-strong:var(--color-ink);--bar-hover:rgb(31 28 30 / 0.05)}.site-header .wordmark-dark{opacity:1}.site-header .wordmark-light{opacity:0}.hero-film-toggle{display:none}`}</style>
          </noscript>
        </>
      )}
      <div className="mx-auto flex h-full max-w-[1240px] items-center gap-4 px-4 sm:gap-8 sm:px-8">
        <Link href="/" aria-label={`${BRAND.name} Startseite`} className="relative flex shrink-0 items-center rounded-lg">
          <Wordmark height={26} className="wordmark-dark sm:hidden" />
          {/* inline-flex (nicht block): sonst fällt die vertikale Zentrierung der Wortmarke weg */}
          <Wordmark height={30} className="wordmark-dark hidden sm:inline-flex" />
          {/* Weisse Wortmarke für die Kopfzeile über dem Film – liegt deckungsgleich über der schwarzen */}
          {overFilm && (
            <span aria-hidden className="wordmark-light absolute inset-0 hidden items-center sm:flex">
              <Wordmark height={30} tone="light" />
            </span>
          )}
        </Link>
        <nav aria-label="Bereiche" className="hidden items-center gap-1 text-[14px] font-medium lg:flex">
          {[
            ["/entdecken", "Entdecken"],
            ["/projekte", "Projekte"],
            ["/anleitungen", "Anleitungen"],
            ["/communities", "Communities"],
            ["/markt", "Marktplatz"],
            ["/blogs", "Blogs"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="site-header-link rounded-lg px-3 py-2 transition-colors">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <Link href="/anmelden" className="site-header-link site-header-strong inline-flex h-9 items-center rounded-xl px-2.5 text-[13px] font-semibold transition-colors sm:px-3.5">
            Anmelden
          </Link>
          <LinkButton href="/registrieren" size="sm">
            Kostenlos starten
          </LinkButton>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="bg-paper">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-6 gap-y-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="col-span-2 md:col-span-1">
          <Wordmark />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{BRAND.description}</p>
          {/* Badge von Apple, unverändert: 40 px hoch (Apples Mindesthöhe), die Datei liegt in dreifacher Auflösung vor */}
          <a href={BRAND.appStoreUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block rounded-[5px]">
            <img src="/badges/app-store.webp" alt={`${BRAND.name} im App Store laden`} width={135} height={40} loading="lazy" decoding="async" className="block h-10 w-auto" />
          </a>
        </div>
        <FooterCol
          title="Entdecken"
          links={[
            ["/projekte", "Projekte"],
            ["/anleitungen", "Anleitungen"],
            ["/communities", "Communities"],
            ["/markt", "Marktplatz"],
            ["/blogs", "Blogs"],
            ["/materialien", "Materialien"],
          ]}
        />
        <FooterCol
          title="Kategorien"
          links={listCategories({ activeOnly: true }).filter((c) => c.focus || ["holz", "keramik", "moebel-upcycling", "3d-druck"].includes(c.slug)).map((c) => [`/entdecken?kategorie=${c.slug}`, c.name] as [string, string])}
        />
        <FooterCol
          title="Vertrauen"
          links={[
            ["/richtlinien/community", "Community-Richtlinien"],
            ["/richtlinien/marktplatz", "Marktplatz-Richtlinien"],
            ["/richtlinien/sicherheit", "Sicherheit bei DIY"],
            ["/rechtliches/datenschutz", "Datenschutz"],
            ["/rechtliches/agb", "Nutzungsbedingungen"],
            ["/rechtliches/impressum", "Impressum"],
            ["/hilfe", "Hilfe"],
            ["/kontakt", "Kontakt"],
          ]}
        />
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-muted sm:px-8">
          <span className="inline-flex flex-wrap items-center gap-x-2">
            <span>© {new Date().getFullYear()} {LEGAL_BRAND}</span>
            <span aria-hidden>|</span>
            <span className="inline-flex items-center gap-1">
              Mit <Heart size={12} fill="currentColor" strokeWidth={0} role="img" aria-label="Herz" className="text-moss" /> gemacht in der Schweiz
            </span>
          </span>
          <span className="font-semibold">{BRAND.claim}</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-[13px] font-bold text-ink">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-muted transition-colors hover:text-ink hover:underline underline-offset-4">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

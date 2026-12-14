import type { Metadata, Viewport } from "next";
import { AnnouncementSlot } from "@/components/announcements/announcement-slot";
import { JsonLd } from "@/components/projects/json-ld";
import { siteJsonLd, OG_BASE } from "@/config/seo";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, ArrowRight, Banknote, BookOpen, Check, CreditCard, Flag, Hourglass, Layers, MessageCircle, PackageCheck, Percent, Plus, ShieldCheck, Store, Truck } from "lucide-react";
import { PROJECT_STATUS_LABEL, DIFFICULTY_LABEL, VISIBILITY_LABEL, listCategories, categoryBySlug, computeFees, formatMoney } from "@werkraum/shared";
import { db } from "@/server/db";
import { currentUser } from "@/server/auth/session";
import { getSetting } from "@/server/settings";
import { MarketingHeader, MarketingFooter } from "@/components/landing/marketing-chrome";
import { CountUp } from "@/components/landing/motion";
import { ClosingScene } from "@/components/landing/closing-scene";
import { HeroFilm } from "@/components/landing/hero-film";
import { ScrollInk } from "@/components/landing/scroll-ink";
import { Stations, type Station } from "@/components/landing/stations";
import { Thread, ThreadAnchor } from "@/components/landing/thread";
import { LinkButton } from "@/components/ui/button";
import { Cover } from "@/components/ui/media";
import { Glyph } from "@/components/ui/glyphs";
import { Avatar, Difficulty } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { BRAND } from "@/config/brand";
import { features as features_ } from "@/server/env";
import { MobileWelcome } from "@/components/landing/mobile-welcome";
import { one } from "@/lib/search-params";

export const metadata: Metadata = {
  title: { absolute: `${BRAND.name} – Das Netzwerk für Selbstgemachtes: Projekte, Anleitungen & Handmade-Marktplatz` },
  description: "Häkeln, Nähen, Holz, Upcycling: Zeig deine Projekte, lerne mit Schritt-für-Schritt-Anleitungen, tausch dich in Communities aus und verkaufe Handgemachtes in der Schweiz.",
  alternates: { canonical: "/" },
  openGraph: { ...OG_BASE, url: "/", title: `${BRAND.name} – Das Netzwerk für Selbstgemachtes`, description: BRAND.description },
};

/** Mobil färbt Safari Status- und Werkzeugleiste im Nachtblau des Willkommensbildschirms, am Desktop wie gewohnt hell. */
export const viewport: Viewport = {
  themeColor: [{ media: "(max-width: 767px)", color: "#0d1626" }, { color: "#FAF8F5" }],
};

export const revalidate = 300;

async function landingData() {
  try {
    // Nur Inhalte aktiver Konten – Projekte gebannter oder gelöschter Konten führen sonst ins Leere (404)
    const visible = { state: "PUBLISHED", visibility: "PUBLIC", owner: { status: "ACTIVE" } } as const;
    const [projects, tutorials, creators, catCounts, latest, communities] = await Promise.all([
      db.project.count({ where: visible }),
      db.tutorial.count({ where: { state: "PUBLISHED", author: { status: "ACTIVE" } } }),
      db.userProfile.count({ where: { projectCount: { gt: 0 }, user: { status: "ACTIVE" } } }),
      db.project.groupBy({ by: ["category"], where: visible, _count: true }),
      db.project.findMany({
        where: { ...visible, status: { not: "ARCHIVED" } },
        orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }],
        take: 12,
        select: {
          id: true,
          slug: true,
          title: true,
          category: true,
          coverUrl: true,
          difficulty: true,
          status: true,
          remixCount: true,
          _count: { select: { updates: true, tutorials: true } },
          owner: { select: { profile: { select: { handle: true, displayName: true, avatarUrl: true } } } },
        },
      }),
      db.community.findMany({
        where: { visibility: "PUBLIC", state: "PUBLISHED", owner: { status: "ACTIVE" } },
        orderBy: [{ isFeatured: "desc" }, { memberCount: "desc" }],
        take: 3,
        select: { id: true, slug: true, name: true, category: true, memberCount: true },
      }),
    ]);
    return { projects, tutorials, creators, catCounts: new Map(catCounts.map((c) => [c.category, c._count])), latest, communities };
  } catch {
    return { projects: 0, tutorials: 0, creators: 0, catCounts: new Map<string, number>(), latest: [], communities: [] };
  }
}

type LatestProject = Awaited<ReturnType<typeof landingData>>["latest"][number];

const ZAHLWORT = ["Null", "Eine", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Elf", "Zwölf", "Dreizehn", "Vierzehn", "Fünfzehn", "Sechzehn", "Siebzehn", "Achtzehn", "Neunzehn", "Zwanzig"];
/** „Fünfzehn Werkstätten“ – aus der Zahl aktiver Kategorien (Admins können Kategorien abschalten). */
function werkstaetten(n: number) {
  const word = ZAHLWORT[n] ?? String(n);
  return n === 1 ? `${word} Werkstatt` : `${word} Werkstätten`;
}


const projectHref = (p: LatestProject) => `/u/${p.owner.profile?.handle}/${p.slug}`;

/** Projektkarte im Schaufenster „Frisch von der Werkbank“. */
function ShowcaseCard({ p }: { p: LatestProject }) {
  return (
    <Link href={projectHref(p)} className="group flex h-full flex-col rounded-[22px] bg-card p-2 transition-colors hover:bg-paper">
      <Cover url={p.coverUrl} alt="" kind="project" ratio="4/3" sizes="(min-width: 1024px) 290px, 33vw" className="rounded-[16px]" />
      {/* Autor:in immer ganz unten – die Karten einer Reihe sind gleich hoch, egal wie viel Inhalt */}
      <div className="flex flex-1 flex-col px-2 pb-1.5 pt-3">
        <p className="flex items-center justify-between gap-2 text-[12px] text-muted">
          <span className="truncate">{categoryBySlug(p.category)?.short}, {PROJECT_STATUS_LABEL[p.status].toLowerCase()}</span>
          <Difficulty level={p.difficulty} />
        </p>
        <h3 className="mb-3 mt-1 line-clamp-2 text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-ink group-hover:underline group-hover:underline-offset-2">{p.title}</h3>
        <p className="mt-auto flex items-center gap-2 border-t border-line pt-2.5 text-[13px] text-muted">
          <Avatar src={p.owner.profile?.avatarUrl} name={p.owner.profile?.displayName ?? ""} size={20} />
          <span className="truncate">{p.owner.profile?.displayName}</span>
        </p>
      </div>
    </Link>
  );
}

/**
 * Ab lg läuft der Faden senkrecht durch die Seitenmitte. Jeder Abschnitt teilt sich deshalb in zwei gleich breite
 * Hälften mit einem 96 px breiten Kanal dazwischen (wie die Schiene der Stationen): Inhalt links in Spalte 1,
 * rechts in Spalte 3, die Mitte bleibt frei.
 */
const SPINE = "lg:grid lg:grid-cols-[minmax(0,1fr)_96px_minmax(0,1fr)] lg:gap-x-0";

/** Bilder und Filme der Startseite (public/landing) – erzeugt mit Nano Banana 3 und Happy Wan. */
const MEDIA = "/landing";
const film = (name: string) => [
  { src: `${MEDIA}/${name}.webm`, type: "video/webm" },
  { src: `${MEDIA}/${name}.mp4`, type: "video/mp4" },
];
const stills = (name: string) => [
  { src: `${MEDIA}/${name}-1920.webp`, width: 1920 },
  { src: `${MEDIA}/${name}-2880.webp`, width: 2880 },
];

/** Standbild und Film einer Station; `key` ist zugleich der Anker (#station-…). */
function stationMedia(key: string, alt: string) {
  return { key, alt, poster: `${MEDIA}/station-${key}-900.webp`, posterLarge: `${MEDIA}/station-${key}-1350.webp`, clip: film(`station-${key}`) };
}

function StationLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex h-11 items-center rounded-full border border-line-strong bg-card px-5 text-[14.5px] font-bold text-ink transition-colors hover:border-ink">
      {children}
    </Link>
  );
}

export default async function Landing({ searchParams }: { searchParams: Promise<{ konto?: string | string[] }> }) {
  const deleted = one((await searchParams).konto) === "geloescht";
  if (await currentUser()) redirect("/feed");
  const d = await landingData();
  const [feeBps, holdDays, autoCompleteDays] = await Promise.all([
    getSetting("commerce.feeBps").catch(() => 600),
    getSetting("commerce.payoutHoldDays").catch(() => 3),
    getSetting("commerce.autoCompleteDays").catch(() => 14),
  ]);
  // Rechenbeispiel mit derselben Gebührenlogik wie der Checkout (Provision nur auf den Warenwert)
  const example = computeFees(4000, 700, Number(feeBps));
  const chf = (minor: number) => formatMoney(minor, "CHF");
  const fee = (Number(feeBps) / 100).toLocaleString("de-CH", { maximumFractionDigits: 2 });
  const categories = listCategories({ activeOnly: true });

  // Mini-Vorschauen der App in den Kacheln – echt wirkende Oberflächen statt Symbolbilder
  const Window = ({ label, chip, children }: { label: string; chip?: React.ReactNode; children: React.ReactNode }) => (
    <div className="overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-card/70 px-4 py-2.5">
        <span className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-line-strong" />
        </span>
        <span className="truncate text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
        <span className="shrink-0">{chip}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
  const Chip = ({ tone = "neutral", children }: { tone?: "neutral" | "moss" | "pine"; children: React.ReactNode }) => (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold", tone === "moss" ? "bg-moss-soft text-moss-ink" : tone === "pine" ? "bg-pine-soft text-pine" : "bg-sunken text-ink-2")}>{children}</span>
  );
  const Progress = ({ value, tone = "moss" }: { value: number; tone?: "moss" | "pine" }) => (
    <span className="block h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
      <span className={cn("block h-full rounded-full", tone === "pine" ? "bg-pine" : "bg-moss")} style={{ width: `${value}%` }} />
    </span>
  );

  /** Die vier Stationen am Faden: vom ersten Projekt bis zum verkauften Stück. */
  const stations: Station[] = [
    {
      ...stationMedia("projekte", "Zwei Hände führen einen Holzhobel über ein Eichenbrett, ein langer Span rollt sich auf."),
      area: "Projekte",
      title: "Halte fest, wie es entsteht.",
      body: "Dokumentiere dein Projekt Schritt für Schritt im Journal – mit Fotos, Meilensteinen, Problemen und Lösungen. Andere sehen, wie es entsteht, und bauen es nach.",
      points: ["Projektjournal mit Zeitstrahl", "Material- und Werkzeuglisten", "Nachbauten verlinken das Original"],
      link: <StationLink href="/projekte">Projekte ansehen</StationLink>,
      demo: (
        <Window label="Projektjournal" chip={<Chip tone="moss">In Bearbeitung</Chip>}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold text-ink">Steinzeug-Vase, gedreht</p>
              <p className="text-[12px] text-muted">Keramik · Mittel · 4 Einträge</p>
            </div>
            <span className="num shrink-0 text-[13px] font-bold text-ink">60 %</span>
          </div>
          <div className="mt-2.5"><Progress value={60} /></div>
          <ol className="mt-4 space-y-0 border-l-2 border-line">
            {[
              ["Tag 1", "Ton geknetet, Boden aufgebaut", "Meilenstein", "bg-ink"],
              ["Tag 3", "Wülste bis zur Schulter – Riss am Rand", "Problem", "bg-moss"],
              ["Tag 4", "Schlicker + Feuchttuch hat geholfen", "Lösung", "bg-pine"],
            ].map(([day, text, tag, dot]) => (
              <li key={day} className="relative py-1.5 pl-5">
                <span className={cn("absolute -left-[6px] top-[13px] size-2.5 rounded-full ring-4 ring-paper", dot)} />
                <span className="text-[11.5px] font-semibold text-muted">{day} · {tag}</span>
                <span className="block text-[14px] font-medium text-ink">{text}</span>
              </li>
            ))}
          </ol>
        </Window>
      ),
    },
    {
      ...stationMedia("anleitungen", "Eine alte Nähmaschine näht mit korallrotem Faden eine gerade Naht entlang einer Kreidelinie auf Leinen."),
      area: "Anleitungen",
      title: "Zeig Schritt für Schritt, wie es geht.",
      body: "Aus deiner Erfahrung wird eine Anleitung: strukturierte Schritte, Materialliste und klare Sicherheitshinweise. Wer nachbaut, hakt Schritte ab und übernimmt das Material direkt in die Einkaufsliste.",
      points: ["Schritte zum Abhaken", "Material in die Einkaufsliste", "Schwierigkeit auf einen Blick"],
      link: <StationLink href="/anleitungen">Anleitungen ansehen</StationLink>,
      demo: (
        <Window label="Hocker aus Eiche" chip={<Chip>2 / 3</Chip>}>
          <Progress value={66} tone="pine" />
          <ul className="mt-3 space-y-1.5">
            {[
              ["Beine auf 45 cm ablängen", true],
              ["Zapfenlöcher bohren – Schutzbrille!", true],
              ["Sitzfläche verleimen", false],
            ].map(([t, done], i) => (
              <li key={i} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 text-[14px]">
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", done ? "border-pine bg-pine text-paper" : "border-field bg-card")}>{done && <Check size={12} strokeWidth={3} />}</span>
                <span className={done ? "text-muted line-through decoration-1" : "font-medium text-ink"}>{t as string}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-pine-soft px-3 py-2.5">
            <span className="text-[13px] font-semibold text-pine">4 Materialien · Eichenkantel, Holzleim …</span>
            <span className="shrink-0 rounded-full bg-pine px-2.5 py-1 text-[11.5px] font-bold text-paper">+ Einkaufsliste</span>
          </div>
        </Window>
      ),
    },
    {
      ...stationMedia("communities", "Drei Menschen arbeiten an einem gemeinsamen Tisch: häkeln, eine Tasse bemalen, einen Holzlöffel schleifen."),
      area: "Communities",
      title: "Finde Leute, die dasselbe machen.",
      body: "Gruppen rund um dein Handwerk: Fragen stellen, Fortschritte zeigen, bei Wettbewerben und Events mitmachen.",
      points: ["Fragen und Antworten", "Treffen und Events", "Wettbewerbe"],
      link: <StationLink href="/communities">Communities ansehen</StationLink>,
      demo: (
        <Window label="Communities" chip={<Chip tone="pine">Offen</Chip>}>
          <ul className="space-y-1.5">
            {(d.communities.length
              ? d.communities.map((c) => ({ key: c.id, name: c.name, glyph: categoryBySlug(c.category)?.glyph ?? "spark", note: `${new Intl.NumberFormat("de-CH").format(c.memberCount)} Mitglieder` }))
              : categories.slice(0, 3).map((c) => ({ key: c.slug, name: c.name, glyph: c.glyph, note: "Beitreten" }))
            ).map((c) => (
              <li key={c.key} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-moss-soft text-moss-ink">
                  <Glyph name={c.glyph} size={18} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink">{c.name}</span>
                <span className="shrink-0 text-[12px] font-medium text-muted">{c.note}</span>
              </li>
            ))}
          </ul>
        </Window>
      ),
    },
    {
      ...stationMedia("marktplatz", "Zwei Hände legen ein in Packpapier gewickeltes, mit roter Schnur verschnürtes Päckchen in einen Versandkarton."),
      area: "Marktplatz",
      title: "Verkaufe, was du gemacht hast.",
      body: "Einzelstücke, Kleinserien, Materialsets und Pläne – direkt von Makern. Viele zeigen das Projekt, aus dem ihr Stück entstanden ist.",
      points: ["Sichere Zahlung über Stripe", "Faire, transparente Gebühren"],
      link: <StationLink href="/markt">Marktplatz ansehen</StationLink>,
      demo: (
        <Window label="Dein Shop" chip={<Chip tone="pine">Kostenlos</Chip>}>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-card p-2.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-sunken text-moss-ink">
                <Glyph name="vessel" size={24} strokeWidth={1.6} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-ink">Tasse, Steinzeug</span>
                <span className="num block text-[13px] font-semibold text-ink-2">CHF 38.–</span>
                <span className="mt-0.5 inline-block text-[11px] font-semibold text-moss-ink">Aus einem Projekt</span>
              </span>
            </div>
            <dl className="divide-y divide-line rounded-xl border border-line bg-card px-3 text-[13.5px]">
              <div className="flex items-center justify-between py-1.5">
                <dt className="text-muted">Shop eröffnen</dt>
                <dd className="font-bold text-pine">kostenlos</dd>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <dt className="text-muted">Provision</dt>
                <dd className="num font-bold text-ink">{fee} %</dd>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <dt className="text-muted">Für Käufer:innen</dt>
                <dd className="font-bold text-ink">keine Gebühr</dd>
              </div>
            </dl>
          </div>
          <ol className="mt-3 grid grid-cols-3 gap-2 text-center text-[11.5px] font-semibold">
            {[
              ["Bezahlt", "bg-pine text-paper"],
              ["Versendet", "bg-pine text-paper"],
              [`Auszahlung nach ${Number(holdDays) === 1 ? "1 Tag" : `${holdDays} Tagen`}`, "border border-line bg-card text-ink-2"],
            ].map(([label, cls]) => (
              <li key={label} className={cn("rounded-lg px-2 py-1.5", cls)}>{label}</li>
            ))}
          </ol>
        </Window>
      ),
    },
  ];

  // Ergänzt Ablauf und Rechenbeispiel (Stripe, Provision, Haltefrist stehen dort schon)
  const trust = [
    { icon: ShieldCheck, title: "Geprüfte Shops", body: "Wer verkauft, verifiziert sich bei Stripe mit Identität und Bankkonto, bevor Zahlungen möglich sind." },
    { icon: Layers, title: "Herkunft sichtbar", body: "Viele Stücke verlinken das Projekt, aus dem sie entstanden sind – du siehst, wie es gemacht wurde." },
    { icon: Flag, title: "Melden & Moderation", body: "Fragwürdige Angebote kannst du melden. Unser Team prüft sie und greift bei Verstössen ein." },
  ];

  const link = "font-semibold text-moss-ink underline underline-offset-2";
  const faq: [string, React.ReactNode][] = [
    [`Was kostet ${BRAND.name}?`, <>Nichts. Entdecken, Projekte dokumentieren, Anleitungen schreiben, bloggen und Communities sind kostenlos. Nur wenn du auf dem Marktplatz verkaufst, fällt pro Verkauf eine Provision von {fee} % auf den Warenwert an – Käufer:innen zahlen keine Gebühren.</>],
    ["Wer kann mitmachen?", <>Alle ab 18 Jahren. Einen Shop eröffnen können Personen und Unternehmen mit Sitz in der Schweiz, in Liechtenstein, Deutschland oder Österreich.</>],
    ["Brauche ich Erfahrung?", <>Nein. Ob {DIFFICULTY_LABEL[1]} oder Profi – du bist willkommen. Jede Anleitung zeigt ihre Schwierigkeit, und in den Communities helfen dir andere weiter.</>],
    ["Wer sieht meine Projekte?", <>Das entscheidest du bei jedem Projekt und Beitrag selbst: {VISIBILITY_LABEL.PUBLIC.toLowerCase()}, nur für Follower oder nur für dich.</>],
    ["Wem gehören meine Inhalte?", <>Dir. Du behältst die Rechte an deinen Fotos, Projekten und Anleitungen. Wer etwas nachbaut, nennt das Original – sichtbar. Mehr in den <Link href="/rechtliches/agb" className={link}>Nutzungsbedingungen</Link>.</>],
    ["Was zeigt mir der Feed?", <>Was gerade auf den Werkbänken entsteht – die neuesten Beiträge immer zuerst, ohne bezahlte Platzierungen. Kategorien, die dich nicht interessieren, blendest du aus, und alles, was du speicherst, bleibt auffindbar.</>],
    ["Wie funktioniert Verkaufen?", <>Du eröffnest in deinem Studio einen Shop, verifizierst dich bei Stripe und stellst Produkte ein. Der Erlös wird {holdDays > 0 ? `${holdDays} ${Number(holdDays) === 1 ? "Tag" : "Tage"} nach` : "nach"} Abschluss einer Bestellung auf dein Bankkonto auszahlbar. Alle Regeln findest du in den <Link href="/richtlinien/marktplatz" className={link}>Marktplatz-Richtlinien</Link>.</>],
    ["Kann ich auch Anleitungen als PDF verkaufen?", <>Ja. Eigene Anleitungen und Schnittmuster verkaufst du als digitales Produkt – Käufer:innen laden die Datei nach dem Kauf direkt herunter. Fremde Anleitungen ohne Lizenz sind nicht erlaubt.</>],
    ["Ist das Bezahlen sicher?", <>Bezahlt wird ausschliesslich im Checkout über Stripe – Kartendaten sehen weder wir noch der Shop. Zahlungen ausserhalb des Checkouts sind nicht erlaubt, denn sie sind die häufigste Betrugsmasche.</>],
    ["Was, wenn mit einer Bestellung etwas nicht stimmt?", <>Melde es über „Problem melden“ in der Bestellung. Der Erlös bleibt bis zur Klärung zurückgehalten, und wir vermitteln bei Bedarf. Kommt keine Erhaltsbestätigung, gilt eine versendete Bestellung nach {autoCompleteDays} Tagen als abgeschlossen.</>],
    ["Kann ich mein Konto löschen?", <>Ja, jederzeit unter <Link href="/einstellungen/konto#loeschen" className={link}>Einstellungen → Konto</Link>. Profil, Beiträge und Projekte werden entfernt. Bestellungen und Rechnungsdaten müssen wir gesetzlich zehn Jahre aufbewahren – vom Profil getrennt.</>],
  ];

  // Kennzahlen nur mit Inhalt – „0 Anleitungen“ wirbt nicht
  const stats = (
    [
      [d.projects, d.projects === 1 ? "Projekt" : "Projekte"],
      [d.tutorials, d.tutorials === 1 ? "Anleitung" : "Anleitungen"],
      [d.creators, "Creator"],
    ] as [number, string][]
  ).filter(([n]) => n > 0);

  return (
    // .landing: Designwerte „Werkbuch 2“ (globals.css) gelten nur auf der Startseite
    <div className="landing bg-paper">
      <JsonLd data={siteJsonLd()} />
      {/* Rückmeldung nach „Konto löschen“ (deleteAccountAction leitet mit ?konto=geloescht hierher) */}
      {deleted && (
        <div role="status" className="border-b border-line bg-moss-soft px-5 py-3 text-center text-[14px] text-ink sm:px-8">
          <span className="font-semibold">Dein Konto wurde gelöscht.</span> Profil, Beiträge und Projekte werden entfernt. Danke, dass du dabei warst.
        </div>
      )}
      {/* Ankündigung über allem – am Desktop über Kopfzeile und Film, auf dem Handy über dem Willkommensbildschirm */}
      <div className="mx-auto max-w-[1240px] px-4 pt-4 empty:hidden sm:px-8 md:pb-4">
        <AnnouncementSlot placement="landing" />
      </div>
      {/* Mobil: nur der Willkommensbildschirm wie in der iOS-App – ohne Kopfzeile, Scroll-Seite und Footer */}
      <MarketingHeader overFilm className="hidden md:block" />
      <main id="main">
        <MobileWelcome apple={features_.apple()} pinterest={features_.pinterest()} beta={!!(await getSetting("app.testflightUrl").catch(() => ""))} />

        {/* Ab md: die Scroll-Seite. Der Rahmen ist `relative`, weil sich der Faden (Thread) an ihm ausrichtet;
            -mt-16 schiebt den Film unter die Kopfzeile. Abschnitte, hinter denen der Faden läuft, heben ihren Inhalt mit z-10 darüber. */}
        <div className="relative hidden md:-mt-16 md:block">
          {/* ── Film: Der Faden verbindet die vier Zeichen des Logos ───────── */}
          <section data-film aria-labelledby="hero-title" className="hero relative isolate flex flex-col overflow-hidden bg-ink text-white">
            <HeroFilm
              start={stills("hero-anfang")}
              end={stills("hero-ende")}
              sources={film("hero")}
              label="Werkbank im Abendlicht: Ein korallroter Faden zieht sich von der Spule zu Hammer, Garnknäuel, Schere und Setzling und verbindet sie."
            />
            <div className="hero-copy relative z-10 mx-auto flex w-full max-w-[1240px] flex-col justify-center px-5 pb-4 pt-24 sm:px-8">
              <h1 id="hero-title" className="hero-title">
                Ein Faden.
                <br />
                Unzählige Projekte.
              </h1>
              <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:gap-12">
                <p className="max-w-[33rem] text-[1.125rem] leading-[1.6] text-white/80">
                  {BRAND.name} verbindet Menschen, die mit ihren Händen erschaffen: Projekte dokumentieren, mit Anleitungen lernen, sich in Communities austauschen – und Handgemachtes kaufen und verkaufen.
                </p>
                <div className="shrink-0">
                  <div className="flex items-center gap-3">
                    <LinkButton href="/registrieren" size="lg" className="px-7">
                      Kostenlos starten
                    </LinkButton>
                    <Link href="/entdecken" className="inline-flex h-12 items-center rounded-xl border border-white/35 px-7 text-[15px] font-semibold text-white transition-colors hover:border-white/70 hover:bg-white/10 focus-visible:outline-white">
                      Entdecken
                    </Link>
                  </div>
                  <p className="mt-3 text-[13px] font-medium text-white/65">Kostenlos. Gemacht in der Schweiz.</p>
                </div>
              </div>
            </div>
            {/* Dort, wo der Faden im Film über die Tischkante fällt, setzt die gezeichnete Linie an */}
            <a href="#faden" className="hero-follow absolute bottom-7 z-10 hidden items-center gap-2 text-[13px] font-semibold text-white/80 transition-colors hover:text-white focus-visible:outline-white lg:inline-flex">
              Dem Faden folgen <ArrowDown size={14} aria-hidden />
            </a>
            <ThreadAnchor className="hero-exit bottom-0" />
          </section>

          {/* ── Der Projektfaden: vier Stationen ──────────────────────────── */}
          <section id="faden" aria-labelledby="faden-title" className="scroll-mt-16 pb-16 lg:pb-0">
            <div className="relative z-10 mx-auto max-w-[1240px] px-5 pb-14 pt-24 sm:px-8 lg:pb-6 lg:pt-36">
              <h2 id="faden-title" className="statement lg:w-[46%]">
                <ScrollInk lines={["Aus einem Projekt wird eine Anleitung.", "Aus der Anleitung ein Nachbau.", "Aus dem Nachbau ein Stück, das jemand kauft."]} />
              </h2>
              <p className="mt-8 max-w-[31rem] text-body-lg text-ink-2">
                Das ist der Projektfaden: Jeder Nachbau nennt sein Original, und viele Stücke im Marktplatz zeigen das Projekt, aus dem sie entstanden sind. So bleibt sichtbar, wer etwas gemacht hat – und wie.
              </p>
            </div>
            <Stations items={stations} />
          </section>

          {/* ── Schaufenster: was gerade entsteht ─────────────────────────── */}
          <section data-header-dark className="bg-ink text-paper" aria-labelledby="showcase-title">
            <div className="relative z-10 mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
              <div className={cn("flex flex-wrap items-end justify-between gap-x-12 gap-y-8", SPINE, "lg:items-end")}>
                <div className="max-w-2xl">
                  <h2 id="showcase-title" className="display text-display text-paper">Frisch von der Werkbank.</h2>
                  <p className="mt-4 text-body-lg text-paper/70">Qualität vor Lautstärke: Hier zeigen Menschen, woran sie gerade arbeiten – vom ersten Skizzenstrich bis zum fertigen Stück.</p>
                </div>
                {stats.length > 0 && (
                  <dl className="flex gap-10 lg:col-start-3 lg:justify-end">
                    {stats.map(([n, label]) => (
                      <div key={label} className="flex flex-col-reverse">
                        <dt className="mt-1.5 text-[13px] font-medium text-paper/60">{label}</dt>
                        <dd className="text-[2.25rem] font-bold leading-none tracking-[-0.03em] text-paper">
                          <CountUp value={n} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              {d.latest.length > 0 ? (
                <ul className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-[repeat(2,minmax(0,1fr))_4rem_repeat(2,minmax(0,1fr))]">
                  {d.latest.slice(0, 8).map((p, i) => (
                    // Mit drei Spalten (md) sechs Karten; ab lg je zwei links und rechts des Fadens – immer volle Reihen
                    <li key={p.id} className={cn(i > 5 && "md:max-lg:hidden", i % 4 === 2 && "lg:col-start-4")}>
                      <ShowcaseCard p={p} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-10 text-paper/60">Die ersten Projekte entstehen gerade.</p>
              )}
              <Link href="/projekte" className="mt-8 inline-flex h-11 items-center rounded-xl border border-white/25 px-5 text-[14.5px] font-semibold text-paper transition-colors hover:border-white/60 hover:bg-white/10 focus-visible:outline-white">
                Alle Projekte ansehen
              </Link>

              <div className={cn("mt-20", SPINE, "lg:items-start")}>
                <h3 className="max-w-[16ch] text-title font-bold text-paper lg:pt-1.5 lg:text-headline lg:leading-tight">{werkstaetten(categories.length)} unter einem Dach</h3>
                <ul className="mt-5 flex flex-wrap gap-2.5 lg:col-start-3 lg:mt-0">
                  {categories.map((c) => {
                    const count = d.catCounts.get(c.slug) ?? 0;
                    return (
                      <li key={c.slug}>
                        <Link
                          href={`/entdecken?kategorie=${c.slug}`}
                          className="flex h-11 items-center gap-2.5 rounded-full border border-white/15 pl-1.5 pr-4 text-[14px] font-semibold text-paper transition-colors hover:border-white/40 focus-visible:outline-white"
                        >
                          <span className="grid size-8 place-items-center rounded-full bg-white/10 text-[#f0a493]">
                            <Glyph name={c.glyph} size={18} strokeWidth={1.7} />
                          </span>
                          {c.name}
                          {count > 0 && <span className="num text-[12px] font-semibold text-paper/50">{count}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>

          {/* ── Vertrauen im Marktplatz ───────────────────── */}
          <section className="relative z-10 mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28" aria-labelledby="trust-title">
            <div className={cn("grid gap-6", SPINE, "lg:items-end")}>
              <h2 id="trust-title" className="display text-display">Fair kaufen und verkaufen.</h2>
              <div className="lg:col-start-3">
                <p className="text-body-lg text-ink-2">Der Shop ergänzt die Community – er dominiert sie nie. Klare Regeln schützen Käufer:innen wie Verkäufer:innen, und jede Gebühr steht vorher fest.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <LinkButton href="/markt" variant="secondary">
                    Zum Marktplatz
                  </LinkButton>
                  <LinkButton href="/richtlinien/marktplatz" variant="ghost">
                    Marktplatz-Richtlinien
                  </LinkButton>
                </div>
              </div>
            </div>

            {/* Ab lg zwei Spalten links und rechts des Fadens: Ablauf und eine Zusage, Rechenbeispiel und zwei Zusagen */}
            <div className={cn("mt-12 grid gap-4 md:grid-cols-3", SPINE, "lg:grid-rows-[1fr_auto_auto] lg:gap-y-5")}>
              {/* Bestellablauf – genau so, wie der Marktplatz abrechnet */}
              <article className="flex flex-col rounded-[28px] border border-line bg-card p-6 sm:p-8 md:col-span-3 lg:col-span-1 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h3 className="text-headline font-bold leading-tight">So läuft eine Bestellung</h3>
                  <span className="rounded-full bg-pine-soft px-2.5 py-1 text-[12px] font-bold text-pine">{holdDays > 0 ? "Auszahlung erst nach der Haltefrist" : "Auszahlung erst nach Abschluss"}</span>
                </div>
                <ol className="mt-7 flex flex-1 flex-col">
                  {[
                    { icon: CreditCard, title: "Bezahlt", body: "Über Stripe – Kartendaten sehen weder Werkuno noch der Shop." },
                    { icon: Truck, title: "Versendet", body: "Der Shop versendet und hinterlegt die Sendungsnummer." },
                    { icon: PackageCheck, title: "Erhalten", body: `Käufer:in bestätigt den Erhalt – sonst gilt die Bestellung ${autoCompleteDays} Tage nach dem Versand als abgeschlossen.` },
                    {
                      icon: Hourglass,
                      title: holdDays > 0 ? `${holdDays} ${Number(holdDays) === 1 ? "Tag" : "Tage"} Haltefrist` : "Klärung offener Fälle",
                      body: holdDays > 0 ? "Zeit für Reklamationen und Erstattungen, bevor das Geld weitergeht." : "Reklamationen und Erstattungen werden geklärt, bevor das Geld weitergeht.",
                    },
                    { icon: Banknote, title: "Ausgezahlt", body: "Der Erlös geht auf das Bankkonto des Shops." },
                  ].map((st, i, all) => (
                    <li key={st.title} className="relative flex flex-1 gap-4 pb-5 last:flex-none last:pb-0">
                      {i < all.length - 1 && <span aria-hidden className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-px bg-line-strong" />}
                      <span className={cn("relative grid size-10 shrink-0 place-items-center rounded-xl border", i === all.length - 1 ? "border-pine bg-pine text-paper" : "border-line bg-paper text-ink-2")}>
                        <st.icon size={18} strokeWidth={1.9} aria-hidden />
                      </span>
                      <div className="pt-1">
                        <p className="text-[15px] font-bold text-ink">
                          <span className="num mr-2 text-[13px] font-semibold text-muted">{i + 1}</span>
                          {st.title}
                        </p>
                        <p className="mt-0.5 text-[14px] leading-relaxed text-muted">{st.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </article>

              {/* Rechenbeispiel aus der echten Gebührenlogik */}
              <article className="flex flex-col rounded-[28px] border border-line bg-card p-6 sm:p-8 md:col-span-3 lg:col-span-1 lg:col-start-3 lg:row-start-1">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-headline font-bold leading-tight">Rechenbeispiel</h3>
                  <Percent size={20} strokeWidth={1.9} className="text-moss-ink" aria-hidden />
                </div>
                <p className="mt-2 text-[14px] text-muted">Ein Stück für {chf(example.subtotal)} mit {chf(example.shipping)} Versand:</p>
                <dl className="mt-5 overflow-hidden rounded-2xl border border-line bg-paper text-[14.5px]">
                  <div className="flex items-center justify-between px-4 py-3">
                    <dt className="text-ink-2">Käufer:in bezahlt</dt>
                    <dd className="num font-semibold text-ink">{chf(example.total)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-line px-4 py-3">
                    <dt className="text-ink-2">Provision {fee} % (nur auf den Warenwert)</dt>
                    <dd className="num font-semibold text-moss-ink">− {chf(example.platformFee)}</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-line bg-card px-4 py-3.5">
                    <dt className="font-bold text-ink">Auszahlung an den Shop</dt>
                    <dd className="num text-[18px] font-extrabold tracking-[-0.01em] text-pine">{chf(example.sellerNet)}</dd>
                  </div>
                </dl>
                <ul className="mt-auto space-y-2 pt-5 text-[14px] text-ink-2">
                  {["Shop eröffnen und einstellen: kostenlos", "Keine Gebühren für Käufer:innen", "Keine bezahlten Platzierungen"].map((t) => (
                    <li key={t} className="flex items-center gap-2">
                      <Check size={15} strokeWidth={2.6} className="shrink-0 text-pine" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
              </article>

              {/* Drei Zusagen, kompakt */}
              {trust.map((t, i) => (
                <div key={t.title} className={cn("flex gap-4 rounded-[22px] border border-line bg-card p-5", ["lg:col-start-1 lg:row-start-3", "lg:col-start-3 lg:row-start-2", "lg:col-start-3 lg:row-start-3"][i])}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink text-paper">
                    <t.icon size={18} strokeWidth={1.9} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold leading-snug">{t.title}</h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{t.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── FAQ ───────────────────────────────────────── */}
          <section className="border-t border-line" aria-labelledby="faq-title">
            <div className={cn("relative z-10 mx-auto grid max-w-[1240px] gap-10 px-5 py-20 sm:px-8 lg:py-28", SPINE)}>
              <div className="lg:sticky lg:top-24 lg:self-start">
                <h2 id="faq-title" className="display text-display">Kurz erklärt.</h2>
                <p className="mt-4 max-w-sm text-body-lg text-ink-2">Die wichtigsten Fragen kurz beantwortet – ausführlich in der Hilfe.</p>

                {/* Weiterhelfen: echte Anlaufstellen statt Deko */}
                <div className="mt-8 rounded-[24px] border border-line bg-card p-5">
                  <p className="text-[15px] font-bold text-ink">Noch etwas offen?</p>
                  <ul className="mt-3 divide-y divide-line">
                    {[
                      { href: "/hilfe", icon: BookOpen, label: "Hilfe-Center", note: "Anleitungen zu allen Funktionen" },
                      { href: "/kontakt", icon: MessageCircle, label: "Kontakt", note: "Wir antworten in der Regel innert zwei Werktagen" },
                      { href: "/richtlinien/marktplatz", icon: Store, label: "Marktplatz-Richtlinien", note: "Regeln, Gebühren, Auszahlungen" },
                    ].map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className="group flex items-center gap-3 py-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-ink-2 ring-1 ring-line">
                            <l.icon size={16} strokeWidth={1.9} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14.5px] font-semibold text-ink group-hover:text-moss-ink">{l.label}</span>
                            <span className="block truncate text-[12.5px] text-muted">{l.note}</span>
                          </span>
                          <ArrowRight size={15} className="shrink-0 text-muted group-hover:text-moss-ink" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3 lg:col-start-3">
                {faq.map(([q, a], i) => (
                  <details key={q} open={i === 0} className="group/faq overflow-hidden rounded-[22px] border border-line bg-card open:border-line-strong">
                    <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4.5 sm:px-6 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 flex-1 text-[16px] font-bold text-ink">{q}</span>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong bg-paper text-ink-2 transition-[transform,background-color,color,border-color] duration-300 group-open/faq:rotate-45 group-open/faq:border-moss group-open/faq:bg-moss group-open/faq:text-paper">
                        <Plus size={16} strokeWidth={2.2} aria-hidden />
                      </span>
                    </summary>
                    <div className="px-5 pb-5 pr-14 text-[15px] leading-relaxed text-ink-2 sm:px-6 sm:pr-16">{a}</div>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* ── Abschluss: Der Faden wird zur Schnur im Bild und führt zur Spule ─────────────── */}
          <section data-header-dark className="closing relative isolate overflow-hidden bg-ink text-white" aria-labelledby="cta-title">
            <ClosingScene
              empty={stills("abschluss-leer")}
              thread={stills("abschluss-faden")}
              end={stills("abschluss-ende")}
              sources={film("abschluss")}
              label="Werkbank im Abendlicht: Ein korallroter Faden hängt von oben herab und führt über die Tischplatte zu einer Garnspule."
            />
            {/* Hier endet die gezeichnete Linie: genau über dem Faden im Bild (waagrechte Bildmitte) */}
            <ThreadAnchor className="left-1/2 top-0" />
            <div className="mx-auto max-w-[1240px] px-5 pt-20 sm:px-8 xl:pt-24">
              <div className="closing-copy">
                <h2 id="cta-title" className="closing-title">
                  Was entsteht als Nächstes auf deiner Werkbank?
                </h2>
                <p className="mt-5 text-body-lg text-white/75">
                  Ein Konto für alles: entdecken, dokumentieren, Anleitungen schreiben, bloggen – und wenn du magst, verkaufen. {DIFFICULTY_LABEL[1]} oder Profi: Du bist willkommen.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <LinkButton href="/registrieren" size="lg" className="px-7">
                    Kostenlos starten
                  </LinkButton>
                  <Link href="/entdecken" className="inline-flex h-12 items-center rounded-xl border border-white/35 px-7 text-[15px] font-semibold text-white transition-colors hover:border-white/70 hover:bg-white/10 focus-visible:outline-white">
                    Zuerst stöbern
                  </Link>
                </div>
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px] font-medium text-white/75">
                  {["Kostenlos, ohne Abo", "Ab 18 Jahren", "Deine Inhalte bleiben deine"].map((t) => (
                    <li key={t} className="flex items-center gap-1.5">
                      <Check size={15} strokeWidth={2.6} className="text-[#8fd1ae]" aria-hidden /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <Thread />
        </div>
      </main>
      {/* Mobil endet die Startseite mit dem Willkommensbildschirm – ohne Footer, wie in der App */}
      <div className="hidden md:block">
        <MarketingFooter />
      </div>
    </div>
  );
}

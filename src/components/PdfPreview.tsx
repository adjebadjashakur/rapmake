import { useState, type CSSProperties, type ReactNode } from "react";
import { Eye, Sparkles } from "lucide-react";

import { apiLogoUrl, type Profile } from "@/lib/api";
import {
  PDF_COVER_TONE_OPTIONS,
  PDF_FONT_OPTIONS,
  PDF_HEX_COLOR_RE,
  PDF_LAYOUT_OPTIONS,
  PDF_LOGO_SIZE_OPTIONS,
  PDF_STYLE_DEFAULT_COLORS,
  PDF_STYLE_DEFAULT_SECONDARY_COLORS,
  PDF_STYLE_OPTIONS,
  ensureDarkHex,
  mixHex,
  type PdfSettings,
} from "@/lib/pdfSettings";

type PreviewPage = "cover" | "toc" | "content" | "timesheet";

type PreviewPalette = {
  accent: string;
  secondary: string;
  primary: string;
  cardBg: string;
  line: string;
  headerSub: string;
  grey: string;
  text: string;
  ifntiGrey: string;
};

type PreviewContext = {
  palette: PreviewPalette;
  studentName: string;
  school: string;
  company: string;
  email: string;
  schoolLogo: string | null;
  companyLogo: string | null;
  fontFamily: string;
  compact: boolean;
  editorial: boolean;
};

const PAGE_LABELS: Record<PreviewPage, string> = {
  cover: "Garde",
  toc: "Sommaire",
  content: "Contenu",
  timesheet: "Relevé",
};

function paletteFor(settings: PdfSettings): PreviewPalette {
  const pale = "#ffffff";
  const accent = PDF_HEX_COLOR_RE.test(settings.accentColor)
    ? settings.accentColor.toLowerCase()
    : PDF_STYLE_DEFAULT_COLORS[settings.style];
  const secondary = PDF_HEX_COLOR_RE.test(settings.secondaryColor)
    ? settings.secondaryColor.toLowerCase()
    : (PDF_STYLE_DEFAULT_SECONDARY_COLORS[settings.style] ?? "#c2410c");
  return {
    accent,
    secondary,
    primary: ensureDarkHex(accent, 0.16),
    cardBg: mixHex(accent, pale, 0.93),
    line: mixHex(accent, pale, 0.78),
    headerSub: mixHex(accent, pale, 0.72),
    grey: "#6b7585",
    text: "#222b38",
    ifntiGrey: "#899298",
  };
}

function fontFamilyFor(settings: PdfSettings): string {
  if (settings.fontFamily === "times") {
    return 'Georgia, "Times New Roman", serif';
  }
  if (settings.fontFamily === "courier") {
    return '"Courier New", ui-monospace, monospace';
  }
  return "Inter, ui-sans-serif, system-ui, sans-serif";
}

function coverVariant(
  settings: PdfSettings,
): "ifnti" | "solid" | "modern" | "minimal" {
  if (settings.style === "ifnti") return "ifnti";
  if (settings.coverTone === "dark") return "solid";
  if (settings.coverTone === "light") return "modern";
  if (settings.style === "moderne") return "modern";
  if (settings.style === "minimal") return "minimal";
  return "solid";
}

function schoolLogoHeight(settings: PdfSettings): number {
  if (settings.logoSize === "large") return 36;
  if (settings.logoSize === "small") return 20;
  return 28;
}

export function PdfPreview({
  settings,
  profile,
}: {
  settings: PdfSettings;
  profile: Profile | null;
}) {
  const [requestedPage, setRequestedPage] = useState<PreviewPage>("cover");
  const palette = paletteFor(settings);
  const pages: { id: PreviewPage; label: string }[] = [];
  if (settings.showCover) pages.push({ id: "cover", label: PAGE_LABELS.cover });
  if (settings.showToc) pages.push({ id: "toc", label: PAGE_LABELS.toc });
  pages.push({ id: "content", label: PAGE_LABELS.content });
  pages.push({ id: "timesheet", label: PAGE_LABELS.timesheet });
  const activePage = pages.some((page) => page.id === requestedPage)
    ? requestedPage
    : (pages[0]?.id ?? "content");
  const pageNumber = pages.findIndex((page) => page.id === activePage) + 1;
  const logoVersion = encodeURIComponent(profile?.updatedAt ?? "");

  const ctx: PreviewContext = {
    palette,
    studentName:
      [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") ||
      "Prénom Nom",
    school: profile?.school || "Établissement",
    company: profile?.company || "Entreprise",
    email: profile?.email || "email@exemple.fr",
    schoolLogo:
      settings.showLogos && profile?.schoolLogo
        ? `${apiLogoUrl("school")}?v=${logoVersion}`
        : null,
    companyLogo:
      settings.showLogos && profile?.companyLogo
        ? `${apiLogoUrl("company")}?v=${logoVersion}`
        : null,
    fontFamily: fontFamilyFor(settings),
    compact: settings.layout === "compact",
    editorial: settings.layout === "editorial",
  };

  const styleLabel =
    PDF_STYLE_OPTIONS.find((option) => option.value === settings.style)
      ?.label ?? settings.style;
  const layoutLabel =
    PDF_LAYOUT_OPTIONS.find((option) => option.value === settings.layout)
      ?.label ?? settings.layout;
  const fontLabel =
    PDF_FONT_OPTIONS.find((option) => option.value === settings.fontFamily)
      ?.label ?? settings.fontFamily;
  const toneLabel =
    PDF_COVER_TONE_OPTIONS.find((option) => option.value === settings.coverTone)
      ?.label ?? settings.coverTone;
  const logoLabel =
    PDF_LOGO_SIZE_OPTIONS.find((option) => option.value === settings.logoSize)
      ?.label ?? settings.logoSize;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
            <Eye className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-bold">Aperçu en direct</div>
            <div className="text-[11px] text-muted-foreground">
              Rendu fidèle au modèle PDF
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2 py-0.5 text-[10px] font-semibold text-primary">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
          Temps réel
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Pages de l'aperçu PDF"
        className="flex flex-wrap gap-1 rounded-xl border bg-background p-1"
      >
        {pages.map((page) => {
          const selected = activePage === page.id;
          return (
            <button
              key={page.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setRequestedPage(page.id)}
              className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {page.label}
            </button>
          );
        })}
      </div>

      <div className="relative mx-auto w-full max-w-[360px]">
        <div
          className="relative aspect-[210/297] w-full overflow-hidden rounded-[10px] bg-white text-slate-800 shadow-[0_20px_45px_-22px_rgba(15,23,42,0.55)] ring-1 ring-black/10"
          style={{ fontFamily: ctx.fontFamily }}
        >
          {activePage === "cover" && (
            <CoverPage
              settings={settings}
              ctx={ctx}
              page={pageNumber}
              total={pages.length}
            />
          )}
          {activePage === "toc" && (
            <TocPage
              settings={settings}
              ctx={ctx}
              page={pageNumber}
              total={pages.length}
            />
          )}
          {activePage === "content" && (
            <ContentPage
              settings={settings}
              ctx={ctx}
              page={pageNumber}
              total={pages.length}
            />
          )}
          {activePage === "timesheet" && (
            <TimesheetPage
              settings={settings}
              ctx={ctx}
              page={pageNumber}
              total={pages.length}
            />
          )}
        </div>
      </div>

      <div className="rounded-xl border bg-background/80 p-3">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {styleLabel} · {layoutLabel}
          </span>
          <span>
            Page {pageNumber} / {pages.length}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/10"
              style={{ backgroundColor: palette.accent }}
            />
            Accent
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full border border-black/10"
              style={{ backgroundColor: palette.secondary }}
            />
            Secondaire
          </span>
          <span>{fontLabel}</span>
          <span>Garde : {toneLabel}</span>
          <span>Logo : {logoLabel}</span>
        </div>
        {!profile?.schoolLogo && settings.showLogos && (
          <p className="mt-2 flex items-start gap-1.5 text-[10px] text-muted-foreground">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
            Ajoutez le logo de votre établissement dans Paramètres → Logos pour
            le retrouver dans l'aperçu et les PDF.
          </p>
        )}
        <p className="mt-1 text-[10px] text-muted-foreground/80">
          Aperçu indicatif — le contenu réel dépend de vos rapports.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------- Pages ---------------------------------- */

function PageShell({
  settings,
  ctx,
  page,
  total,
  children,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
  children: ReactNode;
}) {
  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white">
      {children}
      <PreviewFooter settings={settings} ctx={ctx} page={page} total={total} />
      <Watermark settings={settings} ctx={ctx} />
    </div>
  );
}

function CoverPage({
  settings,
  ctx,
  page,
  total,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
}) {
  const variant = coverVariant(settings);
  const plain = settings.style === "minimal" || ctx.editorial;
  const ifnti = settings.style === "ifnti";
  return (
    <PageShell settings={settings} ctx={ctx} page={page} total={total}>
      <CoverHeader settings={settings} ctx={ctx} variant={variant} />
      <div
        className={`flex flex-1 flex-col overflow-hidden px-5 ${
          ctx.compact
            ? "gap-2 pt-3"
            : ctx.editorial
              ? "gap-3.5 pt-4"
              : "gap-2.5 pt-3.5"
        }`}
      >
        {settings.showStageInfo && (
          <PreviewInfoCard settings={settings} ctx={ctx} plain={plain} />
        )}
        {settings.showConfidentiality && (
          <div
            className={`rounded-[5px] border border-dashed px-3 ${
              ctx.compact ? "py-1.5" : "py-2"
            }`}
            style={{ borderColor: ctx.palette.line }}
          >
            <div className="text-[5.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Mention de confidentialité
            </div>
            <p className="mt-0.5 text-[6.5px] leading-relaxed text-slate-500">
              Ce document contient des informations relatives au stage de{" "}
              {ctx.studentName}. Il est destiné exclusivement à l'établissement
              de formation et à l'entreprise d'accueil.
            </p>
          </div>
        )}
        {!settings.showStageInfo && !settings.showConfidentiality && (
          <p className="text-[7px] italic text-slate-400">
            {ifnti
              ? "Modèle IFNTI — page de garde épurée."
              : "Page de garde sans encadré."}
          </p>
        )}
      </div>
    </PageShell>
  );
}

function CoverHeader({
  settings,
  ctx,
  variant,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  variant: "ifnti" | "solid" | "modern" | "minimal";
}) {
  const { palette } = ctx;
  if (variant === "ifnti") {
    const dark = settings.coverTone === "dark";
    return (
      <div
        className="relative h-[34%] shrink-0 overflow-hidden"
        style={{ backgroundColor: dark ? palette.primary : "#ffffff" }}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 210 100"
          preserveAspectRatio="none"
        >
          <polygon points="0,0 82,0 0,54" fill={palette.ifntiGrey} />
          <polygon points="210,0 136,0 210,56" fill={palette.secondary} />
          <rect
            x="0"
            y="56.4"
            width="210"
            height="2"
            fill={palette.secondary}
          />
          <rect
            x="0"
            y="58.4"
            width="210"
            height="41.6"
            fill={palette.accent}
          />
          <polygon points="0,58.4 0,44.4 60,58.4" fill={palette.accent} />
          <polygon points="210,58.4 210,46.4 164,58.4" fill={palette.accent} />
        </svg>
        {settings.showLogos && (
          <>
            <div className="absolute left-1/2 top-[8%] -translate-x-1/2">
              <LogoPill
                src={ctx.schoolLogo}
                label={ctx.school}
                height={schoolLogoHeight(settings)}
                maxWidth={92}
                elevated
              />
            </div>
            <div className="absolute right-[5%] top-[9%]">
              <LogoPill
                src={ctx.companyLogo}
                label={ctx.company}
                height={Math.max(16, schoolLogoHeight(settings) - 8)}
                maxWidth={60}
                elevated
              />
            </div>
          </>
        )}
        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center px-4 pb-1.5 text-center text-white">
          <span
            className="rounded-full px-1.5 py-[1px] text-[5.5px] font-bold uppercase tracking-[0.14em]"
            style={{ backgroundColor: palette.secondary }}
          >
            Rapport de stage
          </span>
          <span className="mt-0.5 text-[17px] font-bold leading-tight">
            Rapport journalier
          </span>
          <span className="text-[7px] text-sky-100">lundi 2 mars 2026</span>
        </div>
      </div>
    );
  }

  const dark = variant === "solid";
  const textColor = dark ? "#ffffff" : palette.primary;
  const subColor = dark ? palette.headerSub : palette.grey;
  return (
    <div
      className="relative h-[34%] shrink-0 overflow-hidden px-5 pb-3 pt-4"
      style={{
        backgroundColor:
          variant === "modern"
            ? palette.cardBg
            : dark
              ? palette.primary
              : "#ffffff",
      }}
    >
      {variant === "modern" && (
        <>
          <span
            className="absolute left-0 top-0 h-full w-[5px]"
            style={{ backgroundColor: palette.accent }}
          />
          <span
            className="absolute bottom-0 left-0 h-[16px] w-[5px]"
            style={{ backgroundColor: palette.secondary }}
          />
          <span
            className="absolute inset-x-0 bottom-0 h-[3px]"
            style={{ backgroundColor: palette.primary }}
          />
        </>
      )}
      {variant === "solid" && (
        <span className="absolute inset-x-0 bottom-0 flex h-[3px]">
          <span
            className="w-2/5"
            style={{ backgroundColor: palette.secondary }}
          />
          <span
            className="flex-1"
            style={{ backgroundColor: palette.accent }}
          />
        </span>
      )}
      {variant === "minimal" && (
        <span
          className="absolute inset-x-5 bottom-0 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, ${palette.secondary} 0 22%, ${palette.accent} 22% 100%)`,
          }}
        />
      )}
      {settings.showLogos && (
        <div className="flex items-start justify-between gap-2">
          <LogoPill
            src={ctx.schoolLogo}
            label={ctx.school}
            height={schoolLogoHeight(settings)}
            maxWidth={86}
            elevated={dark}
            bordered={!dark}
          />
          <LogoPill
            src={ctx.companyLogo}
            label={ctx.company}
            height={Math.max(16, schoolLogoHeight(settings) - 8)}
            maxWidth={68}
            elevated={dark}
            bordered={!dark}
          />
        </div>
      )}
      <div className="absolute inset-x-5 bottom-3 text-center">
        <div
          className="text-[5.5px] font-bold uppercase tracking-[0.18em]"
          style={{ color: subColor }}
        >
          Rapport de stage
        </div>
        <div
          className="mt-0.5 text-[17px] font-bold leading-tight"
          style={{ color: textColor }}
        >
          Rapport journalier
        </div>
        <div className="text-[7px]" style={{ color: subColor }}>
          lundi 2 mars 2026
        </div>
      </div>
    </div>
  );
}

function PreviewInfoCard({
  settings,
  ctx,
  plain,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  plain: boolean;
}) {
  const { palette } = ctx;
  const cardStyle: CSSProperties = plain
    ? {
        backgroundColor: "#ffffff",
        borderTop: `0.5px solid ${palette.line}`,
        borderBottom: `0.5px solid ${palette.line}`,
      }
    : {
        backgroundColor: palette.cardBg,
        borderLeft: `3px solid ${
          settings.style === "ifnti" ? palette.secondary : palette.accent
        }`,
        borderTop: `0.5px solid ${palette.line}`,
        borderRight: `0.5px solid ${palette.line}`,
        borderBottom: `0.5px solid ${palette.line}`,
      };
  const fields: [string, string][] = [
    ["Stagiaire", ctx.studentName],
    ["Entreprise", ctx.company],
    ["Établissement", ctx.school],
    settings.showContact
      ? ["Contact", ctx.email]
      : ["Formation", "Master informatique"],
  ];
  return (
    <div
      className={`rounded-[5px] ${ctx.compact ? "px-2.5 py-2" : "px-3 py-2.5"}`}
      style={cardStyle}
    >
      <div className="text-[5.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
        Informations du stage
      </div>
      <div
        className={`mt-1.5 grid grid-cols-2 ${
          ctx.compact ? "gap-x-3 gap-y-1" : "gap-x-4 gap-y-1.5"
        }`}
      >
        {fields.map(([label, value]) => (
          <PreviewField
            key={label}
            label={label}
            value={value}
            color={palette.primary}
          />
        ))}
      </div>
    </div>
  );
}

function PreviewField({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="min-w-0">
      <div className="text-[5px] font-bold uppercase tracking-[0.1em] text-slate-400">
        {label}
      </div>
      <div
        className="truncate text-[7px] font-semibold"
        style={{ color }}
        title={value}
      >
        {value}
      </div>
    </div>
  );
}

function PreviewCard({
  label,
  settings,
  ctx,
  children,
}: {
  label: string;
  settings: PdfSettings;
  ctx: PreviewContext;
  children: ReactNode;
}) {
  const plain = settings.style === "minimal" || ctx.editorial;
  const { palette } = ctx;
  const cardStyle: CSSProperties = plain
    ? {
        backgroundColor: "#ffffff",
        borderTop: `0.5px solid ${palette.line}`,
        borderBottom: `0.5px solid ${palette.line}`,
      }
    : {
        backgroundColor: palette.cardBg,
        borderLeft: `3px solid ${
          settings.style === "ifnti" ? palette.secondary : palette.accent
        }`,
        borderTop: `0.5px solid ${palette.line}`,
        borderRight: `0.5px solid ${palette.line}`,
        borderBottom: `0.5px solid ${palette.line}`,
      };
  return (
    <div
      className={`rounded-[5px] ${ctx.compact ? "px-2.5 py-1.5" : "px-3 py-2"}`}
      style={cardStyle}
    >
      <div className="text-[5.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-[7px] leading-relaxed text-slate-700">
        {children}
      </div>
    </div>
  );
}

function TocPage({
  settings,
  ctx,
  page,
  total,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
}) {
  const entries = [
    ["Informations du stage", 3],
    ["Date et horaires", 3],
    ["Mise à jour clé", 3],
    ["Résumé du travail", 3],
    ["Tâches réalisées", 4],
    ["Visas", 5],
  ] as const;
  return (
    <PageShell settings={settings} ctx={ctx} page={page} total={total}>
      <PageHeader
        title="Sommaire"
        subtitle="Rapport journalier — lundi 2 mars 2026"
        settings={settings}
        ctx={ctx}
      />
      <div className="flex-1 overflow-hidden px-6 pt-5">
        <div
          className="text-[17px] font-bold"
          style={{ color: ctx.palette.primary }}
        >
          Sommaire
        </div>
        <div
          className="mt-1 h-[2px] w-9"
          style={{ backgroundColor: ctx.palette.accent }}
        />
        <div className="mt-5 space-y-3">
          {entries.map(([label, entryPage], index) => (
            <div key={label} className="flex items-center gap-2">
              <span
                className="grid h-4 w-4 shrink-0 place-items-center rounded-[3px] text-[5.5px] font-bold text-white"
                style={{
                  backgroundColor:
                    index % 3 === 2 && settings.style === "ifnti"
                      ? ctx.palette.secondary
                      : ctx.palette.primary,
                }}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-[8px] font-semibold text-slate-700">
                {label}
              </span>
              <span
                className="flex-1 border-b border-dotted"
                style={{ borderColor: ctx.palette.line }}
              />
              <span
                className="text-[7px] font-bold"
                style={{ color: ctx.palette.accent }}
              >
                {entryPage}
              </span>
            </div>
          ))}
        </div>
        {!settings.showStageInfo && (
          <p className="mt-5 text-[6.5px] italic text-slate-400">
            Les informations du stage sont masquées dans les pages de contenu.
          </p>
        )}
      </div>
    </PageShell>
  );
}

function PageHeader({
  title,
  subtitle,
  settings,
  ctx,
}: {
  title: string;
  subtitle: string;
  settings: PdfSettings;
  ctx: PreviewContext;
}) {
  const { palette } = ctx;
  const variant = coverVariant(settings);
  const height = ctx.compact ? "h-[46px]" : "h-[52px]";
  if (variant === "ifnti") {
    return (
      <div
        className={`relative flex ${height} shrink-0 items-center justify-between gap-3 overflow-hidden px-4`}
        style={{ backgroundColor: palette.cardBg }}
      >
        <span
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{ backgroundColor: palette.accent }}
        />
        <span
          className="absolute left-0 top-0 h-full w-[3px]"
          style={{ backgroundColor: palette.accent }}
        />
        <span
          className="absolute left-0 top-0 h-[3px] w-7"
          style={{ backgroundColor: palette.secondary }}
        />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-3 w-5"
          viewBox="0 0 20 12"
        >
          <polygon points="20,0 20,12 0,12" fill={palette.secondary} />
        </svg>
        <div className="min-w-0">
          <div
            className="truncate text-[11px] font-bold"
            style={{ color: palette.primary }}
          >
            {title}
          </div>
          <div className="truncate text-[6.5px] text-slate-500">{subtitle}</div>
        </div>
        <HeaderLogos settings={settings} ctx={ctx} dark={false} />
      </div>
    );
  }
  if (variant === "solid") {
    return (
      <div
        className={`relative flex ${height} shrink-0 items-center justify-between gap-3 overflow-hidden px-4`}
        style={{ backgroundColor: palette.primary }}
      >
        <span
          className="absolute inset-x-0 bottom-0 h-[2.5px]"
          style={{ backgroundColor: palette.accent }}
        />
        <span
          className="absolute bottom-0 left-0 h-[2.5px] w-10"
          style={{ backgroundColor: palette.secondary }}
        />
        <div className="min-w-0 text-white">
          <div className="truncate text-[11px] font-bold">{title}</div>
          <div
            className="truncate text-[6.5px]"
            style={{ color: palette.headerSub }}
          >
            {subtitle}
          </div>
        </div>
        <HeaderLogos settings={settings} ctx={ctx} dark />
      </div>
    );
  }
  if (variant === "modern") {
    return (
      <div
        className={`relative flex ${height} shrink-0 items-center justify-between gap-3 overflow-hidden px-4`}
        style={{ backgroundColor: palette.cardBg }}
      >
        <span
          className="absolute left-0 top-0 h-full w-[3px]"
          style={{ backgroundColor: palette.accent }}
        />
        <span
          className="absolute bottom-0 left-0 h-3 w-[3px]"
          style={{ backgroundColor: palette.secondary }}
        />
        <div className="min-w-0 pl-1">
          <div
            className="truncate text-[11px] font-bold"
            style={{ color: palette.primary }}
          >
            {title}
          </div>
          <div className="truncate text-[6.5px] text-slate-500">{subtitle}</div>
        </div>
        <HeaderLogos settings={settings} ctx={ctx} dark={false} />
      </div>
    );
  }
  return (
    <div
      className={`relative flex ${height} shrink-0 items-center justify-between gap-3 overflow-hidden px-4`}
    >
      <div className="min-w-0">
        <div
          className="truncate text-[11px] font-bold"
          style={{ color: palette.primary }}
        >
          {title}
        </div>
        <div className="truncate text-[6.5px] text-slate-500">{subtitle}</div>
      </div>
      <HeaderLogos settings={settings} ctx={ctx} dark={false} />
      <span
        className="absolute inset-x-4 bottom-0 h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, ${palette.secondary} 0 24%, ${palette.accent} 24% 100%)`,
        }}
      />
    </div>
  );
}

function HeaderLogos({
  settings,
  ctx,
  dark,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  dark: boolean;
}) {
  const logos = settings.showLogos
    ? [ctx.schoolLogo, ctx.companyLogo].filter(Boolean)
    : [];
  if (logos.length) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        {settings.showLogos && ctx.schoolLogo && (
          <LogoPill
            src={ctx.schoolLogo}
            label={ctx.school}
            height={18}
            maxWidth={42}
            elevated={dark}
            bordered={!dark}
          />
        )}
        {settings.showLogos && ctx.companyLogo && (
          <LogoPill
            src={ctx.companyLogo}
            label={ctx.company}
            height={18}
            maxWidth={42}
            elevated={dark}
            bordered={!dark}
          />
        )}
      </div>
    );
  }
  return (
    <span
      className="max-w-[100px] shrink-0 truncate text-right text-[5.5px]"
      style={{ color: dark ? ctx.palette.headerSub : ctx.palette.grey }}
    >
      {[ctx.school, ctx.company].filter(Boolean).join(" · ")}
    </span>
  );
}

function ContentPage({
  settings,
  ctx,
  page,
  total,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
}) {
  const { palette } = ctx;
  return (
    <PageShell settings={settings} ctx={ctx} page={page} total={total}>
      <PageHeader
        title="Rapport journalier"
        subtitle="lundi 2 mars 2026"
        settings={settings}
        ctx={ctx}
      />
      <div
        className={`flex flex-1 flex-col overflow-hidden px-5 ${
          ctx.compact
            ? "gap-1.5 pt-2.5"
            : ctx.editorial
              ? "gap-3.5 pt-4"
              : "gap-2.5 pt-3"
        }`}
      >
        {settings.showStageInfo && (
          <PreviewInfoCard
            settings={settings}
            ctx={ctx}
            plain={settings.style === "minimal" || ctx.editorial}
          />
        )}
        <PreviewCard label="Mise à jour clé" settings={settings} ctx={ctx}>
          <p style={{ textAlign: settings.alignment }} className="line-clamp-2">
            Mise en place du générateur PDF et personnalisation des rapports de
            stage.
          </p>
        </PreviewCard>
        <PreviewCard label="Résumé du travail" settings={settings} ctx={ctx}>
          <p style={{ textAlign: settings.alignment }} className="line-clamp-2">
            Développement de l'aperçu en direct, ajout des styles de rendu et
            vérification des exports.
          </p>
        </PreviewCard>
        <PreviewCard label="Tâches réalisées" settings={settings} ctx={ctx}>
          <ul className="space-y-0.5">
            {[
              "Créer le menu dédié à l'apparence",
              "Personnaliser le modèle IFNTI",
            ].map((task) => (
              <li key={task} className="flex items-start gap-1.5">
                <span
                  className="mt-[3px] h-1 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: palette.accent }}
                />
                <span>{task}</span>
              </li>
            ))}
          </ul>
        </PreviewCard>
        {settings.showVisa && (
          <div className="mt-auto grid grid-cols-2 gap-2 pb-1">
            {["Le stagiaire", "Le maître de stage"].map((label) => (
              <div
                key={label}
                className="rounded-[4px] border-t-2 bg-white px-2 py-1.5"
                style={{ borderColor: palette.accent }}
              >
                <div className="text-[5px] font-bold uppercase tracking-[0.1em] text-slate-500">
                  {label}
                </div>
                <div className="mt-2 flex items-center gap-1 text-[5px] text-slate-400">
                  <span>Date</span>
                  <span className="h-px flex-1 bg-slate-300" />
                </div>
                <div className="mt-1.5 border-t border-slate-300 pt-0.5 text-[5.5px] text-slate-400">
                  Signature
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

function TimesheetPage({
  settings,
  ctx,
  page,
  total,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
}) {
  const { palette } = ctx;
  const rows = [
    ["02/03/2026", "Travaillé", "8 h 30"],
    ["03/03/2026", "Télétravail", "8 h"],
    ["04/03/2026", "Absence", "—"],
  ];
  return (
    <PageShell settings={settings} ctx={ctx} page={page} total={total}>
      <PageHeader
        title="Relevé de présence"
        subtitle="Mars 2026"
        settings={settings}
        ctx={ctx}
      />
      <div
        className={`flex flex-1 flex-col overflow-hidden px-5 ${
          ctx.compact ? "gap-2 pt-2.5" : "gap-3 pt-3.5"
        }`}
      >
        {settings.showStageInfo && (
          <div
            className="rounded-[5px] border px-3 py-2"
            style={{
              backgroundColor: palette.cardBg,
              borderColor: palette.line,
            }}
          >
            <div className="text-[5.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
              Cadre du stage
            </div>
            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1">
              <PreviewField
                label="Stagiaire"
                value={ctx.studentName}
                color={palette.primary}
              />
              <PreviewField
                label="Établissement"
                value={ctx.school}
                color={palette.primary}
              />
              <PreviewField
                label="Mois"
                value="Mars 2026"
                color={palette.primary}
              />
              <PreviewField
                label="Durée hebdomadaire"
                value="35 h"
                color={palette.primary}
              />
            </div>
          </div>
        )}
        <div
          className="overflow-hidden rounded-[5px] border"
          style={{ borderColor: palette.line }}
        >
          <div
            className="grid grid-cols-[1.1fr_1.4fr_0.8fr] px-2 py-1.5 text-[5.5px] font-bold uppercase tracking-[0.1em] text-white"
            style={{ backgroundColor: palette.accent }}
          >
            <span>Date</span>
            <span>Statut</span>
            <span className="text-right">Heures</span>
          </div>
          {rows.map(([date, status, hours], index) => (
            <div
              key={date}
              className="grid grid-cols-[1.1fr_1.4fr_0.8fr] items-center px-2 py-1.5 text-[6.5px]"
              style={{
                backgroundColor: index % 2 === 1 ? palette.cardBg : "#ffffff",
                borderTop: `0.5px solid ${palette.line}`,
              }}
            >
              <span>{date}</span>
              <span
                className={
                  status === "Absence"
                    ? "font-semibold text-slate-400"
                    : "font-semibold"
                }
                style={
                  status === "Absence" ? undefined : { color: palette.primary }
                }
              >
                {status}
              </span>
              <span
                className="text-right font-bold"
                style={{
                  color: hours === "—" ? palette.grey : palette.accent,
                }}
              >
                {hours}
              </span>
            </div>
          ))}
        </div>
        <PreviewCard label="Totaux du mois" settings={settings} ctx={ctx}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <PreviewField
              label="Jours travaillés"
              value="20"
              color={palette.primary}
            />
            <PreviewField
              label="Télétravail"
              value="4"
              color={palette.primary}
            />
            <PreviewField
              label="Heures réalisées"
              value="154 h"
              color={palette.primary}
            />
            <PreviewField label="Rapports" value="20" color={palette.primary} />
          </div>
        </PreviewCard>
      </div>
    </PageShell>
  );
}

function PreviewFooter({
  settings,
  ctx,
  page,
  total,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
  page: number;
  total: number;
}) {
  const custom = settings.footerText.trim();
  const left =
    custom ||
    (page === 1
      ? "rapMake — Journal de stage"
      : settings.showConfidentiality
        ? "Document confidentiel — rapMake"
        : "rapMake — Journal de stage");
  const showLeft = settings.showFooter;
  const showRight = settings.showPageNumbers;
  return (
    <div
      className="relative z-10 mt-auto flex h-[24px] shrink-0 items-center justify-between gap-2 px-4 text-[6px] text-slate-500"
      style={{
        borderTop: showLeft ? `0.5px solid ${ctx.palette.line}` : undefined,
      }}
    >
      {showLeft ? (
        <span className="min-w-0 flex-1 truncate">{left}</span>
      ) : (
        <span className="flex-1" />
      )}
      <span className="shrink-0 whitespace-nowrap text-center font-medium">
        Document généré avec rapMake.
      </span>
      {showRight ? (
        <span className="min-w-0 flex-1 whitespace-nowrap text-right">
          Page {page} / {total}
        </span>
      ) : (
        <span className="flex-1" />
      )}
    </div>
  );
}

function Watermark({
  settings,
  ctx,
}: {
  settings: PdfSettings;
  ctx: PreviewContext;
}) {
  const text = settings.watermarkText.trim().toUpperCase();
  if (!text) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
      <span
        className="rotate-[-32deg] whitespace-nowrap text-[25px] font-black uppercase tracking-[0.16em] opacity-55"
        style={{ color: mixHex(ctx.palette.grey, "#ffffff", 0.55) }}
      >
        {text}
      </span>
    </div>
  );
}

function LogoPill({
  src,
  label,
  height,
  maxWidth,
  elevated = false,
  bordered = false,
}: {
  src: string | null;
  label: string;
  height: number;
  maxWidth: number;
  elevated?: boolean;
  bordered?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-[4px] bg-white px-1.5 py-1 ${
        elevated ? "shadow-sm ring-1 ring-black/5" : ""
      } ${bordered ? "ring-1 ring-slate-200" : ""}`}
      style={{ maxWidth }}
    >
      {src ? (
        <img
          src={src}
          alt={label}
          className="w-auto object-contain"
          style={{ height, maxWidth: maxWidth - 12 }}
        />
      ) : (
        <span className="max-w-full truncate text-[5.5px] font-semibold text-slate-600">
          {label}
        </span>
      )}
    </span>
  );
}

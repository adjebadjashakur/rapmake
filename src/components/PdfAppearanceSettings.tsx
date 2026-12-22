import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  Check,
  Palette,
  RotateCcw,
} from "lucide-react";

import { type Profile } from "@/lib/api";
import {
  DEFAULT_PDF_SETTINGS,
  PDF_ALIGNMENT_OPTIONS,
  PDF_COLOR_PRESETS,
  PDF_COVER_TONE_OPTIONS,
  PDF_FONT_OPTIONS,
  PDF_FOOTER_TEXT_MAX_LENGTH,
  PDF_HEX_COLOR_RE,
  PDF_LAYOUT_OPTIONS,
  PDF_LOGO_SIZE_OPTIONS,
  PDF_SECONDARY_COLOR_PRESETS,
  PDF_STYLE_DEFAULT_COLORS,
  PDF_STYLE_DEFAULT_FONTS,
  PDF_STYLE_DEFAULT_SECONDARY_COLORS,
  PDF_STYLE_OPTIONS,
  PDF_VISIBILITY_OPTIONS,
  PDF_WATERMARK_MAX_LENGTH,
  type PdfAlignment,
  type PdfSettings,
  type PdfStyle,
} from "@/lib/pdfSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PdfPreview } from "@/components/PdfPreview";

const ALIGNMENT_ICONS: Record<PdfAlignment, typeof AlignLeft> = {
  left: AlignLeft,
  center: AlignCenter,
  justify: AlignJustify,
};

type Props = {
  settings: PdfSettings;
  profile: Profile | null;
  onChange: (settings: PdfSettings) => void;
};

export function PdfAppearanceSettings({ settings, profile, onChange }: Props) {
  function selectStyle(style: PdfStyle) {
    onChange({
      ...settings,
      style,
      accentColor: PDF_STYLE_DEFAULT_COLORS[style],
      secondaryColor: PDF_STYLE_DEFAULT_SECONDARY_COLORS[style],
      fontFamily: PDF_STYLE_DEFAULT_FONTS[style],
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card/70 px-4 py-3">
        <p className="text-xs text-muted-foreground">
          Les modifications sont appliquées à tous les PDF après enregistrement
          : rapports journaliers et hebdomadaires, relevé mensuel et bilan de
          stage.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange(DEFAULT_PDF_SETTINGS)}
        >
          <RotateCcw className="h-4 w-4" /> Réinitialiser
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <fieldset>
            <legend className="text-sm font-semibold">
              Style de rendu final
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PDF_STYLE_OPTIONS.map((option) => {
                const selected = settings.style === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectStyle(option.value)}
                    className={`relative rounded-2xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                        : "bg-background hover:bg-muted/40"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold">
                        <span className="flex -space-x-1">
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{
                              backgroundColor: option.defaultColor,
                            }}
                          />
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/10"
                            style={{
                              backgroundColor: option.defaultSecondaryColor,
                            }}
                          />
                        </span>
                        {option.label}
                      </span>
                      <span className="flex items-center gap-1.5">
                        {option.badge && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            {option.badge}
                          </span>
                        )}
                        {selected && (
                          <Check className="h-4 w-4 shrink-0 text-primary" />
                        )}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 rounded-2xl border bg-background/60 p-4 sm:grid-cols-2">
            <ColorControl
              label="Couleur principale"
              description="Titres, en-têtes et accents des cartes."
              value={settings.accentColor}
              fallback={PDF_STYLE_DEFAULT_COLORS[settings.style]}
              presets={PDF_COLOR_PRESETS}
              onChange={(accentColor) => onChange({ ...settings, accentColor })}
            />
            <ColorControl
              label="Couleur secondaire"
              description="Détails, badges et rappels visuels."
              value={settings.secondaryColor}
              fallback={
                PDF_STYLE_DEFAULT_SECONDARY_COLORS[settings.style] ?? "#c2410c"
              }
              presets={PDF_SECONDARY_COLOR_PRESETS}
              onChange={(secondaryColor) =>
                onChange({ ...settings, secondaryColor })
              }
            />
          </div>

          <fieldset>
            <legend className="text-sm font-semibold">
              Police du document
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {PDF_FONT_OPTIONS.map((option) => {
                const selected = settings.fontFamily === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChange({ ...settings, fontFamily: option.value })
                    }
                    className={`rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? "border-primary/50 bg-primary/5"
                        : "bg-background hover:bg-muted/40"
                    }`}
                  >
                    <span
                      className={`block text-lg font-bold leading-none ${option.className}`}
                    >
                      Aa
                    </span>
                    <span className="mt-1.5 block text-sm font-semibold">
                      {option.label}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-semibold">
                Alignement du texte
              </legend>
              <div className="mt-2 flex rounded-xl border bg-background p-1">
                {PDF_ALIGNMENT_OPTIONS.map((option) => {
                  const Icon = ALIGNMENT_ICONS[option.value];
                  const selected = settings.alignment === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...settings, alignment: option.value })
                      }
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="h-4 w-4" /> {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold">
                Disposition / densité
              </legend>
              <div className="mt-2 grid gap-2">
                {PDF_LAYOUT_OPTIONS.map((option) => {
                  const selected = settings.layout === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...settings, layout: option.value })
                      }
                      className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? "border-primary/50 bg-primary/5"
                          : "bg-background hover:bg-muted/40"
                      }`}
                    >
                      <span className="block text-sm font-semibold">
                        {option.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-semibold">
                Ambiance de la page de garde
              </legend>
              <div className="mt-2 flex rounded-xl border bg-background p-1">
                {PDF_COVER_TONE_OPTIONS.map((option) => {
                  const selected = settings.coverTone === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      title={option.description}
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...settings, coverTone: option.value })
                      }
                      className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {PDF_COVER_TONE_OPTIONS.find(
                  (option) => option.value === settings.coverTone,
                )?.description ?? ""}
              </p>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold">
                Taille des logos
              </legend>
              <div className="mt-2 flex rounded-xl border bg-background p-1">
                {PDF_LOGO_SIZE_OPTIONS.map((option) => {
                  const selected = settings.logoSize === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...settings, logoSize: option.value })
                      }
                      className={`flex-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Ajuste le logo de l'établissement et de l'entreprise sur la page
                de garde.
              </p>
            </fieldset>
          </div>

          <fieldset className="rounded-2xl border bg-background/60 p-4">
            <legend className="px-1 text-sm font-semibold">
              Filigrane et pied de page
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="pdf-watermark"
                  className="text-xs font-semibold"
                >
                  Texte du filigrane
                </label>
                <Input
                  id="pdf-watermark"
                  value={settings.watermarkText}
                  maxLength={PDF_WATERMARK_MAX_LENGTH}
                  placeholder="Ex. : Brouillon, Confidentiel…"
                  onChange={(event) =>
                    onChange({
                      ...settings,
                      watermarkText: event.target.value,
                    })
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  Affiché en diagonale sur toutes les pages (vide = aucun
                  filigrane).
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pdf-footer" className="text-xs font-semibold">
                  Texte personnalisé du pied de page
                </label>
                <Input
                  id="pdf-footer"
                  value={settings.footerText}
                  maxLength={PDF_FOOTER_TEXT_MAX_LENGTH}
                  placeholder="Ex. : Journal de stage — 2026"
                  onChange={(event) =>
                    onChange({ ...settings, footerText: event.target.value })
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  Remplace la mention « rapMake — Journal de stage » à gauche du
                  pied de page.
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">
              Informations affichées
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PDF_VISIBILITY_OPTIONS.map((option) => {
                const checked = settings[option.key];
                return (
                  <label
                    key={option.key}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                      checked
                        ? "border-primary/40 bg-primary/5"
                        : "bg-background"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) =>
                        onChange({
                          ...settings,
                          [option.key]: event.target.checked,
                        })
                      }
                      className="mt-0.5 h-4 w-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-2xl border bg-muted/30 p-4">
            <PdfPreview settings={settings} profile={profile} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function ColorControl({
  label,
  description,
  value,
  fallback,
  presets,
  onChange,
}: {
  label: string;
  description: string;
  value: string;
  fallback: string;
  presets: { label: string; color: string }[];
  onChange: (value: string) => void;
}) {
  const isValid = PDF_HEX_COLOR_RE.test(value);
  const current = isValid ? value : fallback;
  return (
    <div>
      <div className="text-xs font-semibold">{label}</div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {presets.map((preset) => {
          const active =
            isValid && value.toLowerCase() === preset.color.toLowerCase();
          return (
            <button
              key={`${label}-${preset.color}`}
              type="button"
              title={preset.label}
              aria-label={`${label} : ${preset.label}`}
              aria-pressed={active}
              onClick={() => onChange(preset.color)}
              className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-105 ${
                active
                  ? "border-foreground ring-2 ring-primary/30"
                  : "border-white shadow-sm"
              }`}
              style={{ backgroundColor: preset.color }}
            />
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="color"
            aria-label={`Choisir une ${label.toLowerCase()} personnalisée`}
            value={current}
            onChange={(event) => onChange(event.target.value.toLowerCase())}
            className="h-9 w-11 cursor-pointer rounded-md border bg-background p-1"
          />
          Personnalisée
        </label>
        <Input
          aria-label={`Code hexadécimal — ${label.toLowerCase()}`}
          aria-invalid={!isValid}
          value={value}
          maxLength={7}
          onChange={(event) => onChange(event.target.value)}
          placeholder={fallback}
          className="h-9 w-28 font-mono text-xs"
        />
      </div>
      {!isValid && (
        <p className="mt-1.5 text-xs font-medium text-destructive">
          {label} invalide (format attendu : #RRGGBB).
        </p>
      )}
    </div>
  );
}

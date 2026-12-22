import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Image as ImageIcon, Palette, Save } from "lucide-react";

import { apiGetProfile, apiSavePdfSettings, type Profile } from "@/lib/api";
import {
  DEFAULT_PDF_SETTINGS,
  PDF_HEX_COLOR_RE,
  resolvePdfSettings,
  type PdfSettings,
} from "@/lib/pdfSettings";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/Loader";
import { PdfAppearanceSettings } from "@/components/PdfAppearanceSettings";

export const Route = createFileRoute("/_authenticated/appearance")({
  head: () => ({
    meta: [
      { title: "Apparence des PDF — rapMake" },
      {
        name: "description",
        content:
          "Personnalisez le style, les couleurs, la mise en page et les informations affichées dans vos PDF de stage.",
      },
      { property: "og:title", content: "Apparence des PDF — rapMake" },
      {
        property: "og:description",
        content:
          "Personnalisez le style, les couleurs, la mise en page et les informations affichées dans vos PDF de stage.",
      },
    ],
  }),
  component: AppearancePage,
});

function AppearancePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<PdfSettings>(DEFAULT_PDF_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    apiGetProfile()
      .then((loaded) => {
        setProfile(loaded);
        setSettings(resolvePdfSettings(loaded?.pdfSettings));
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Erreur"),
      )
      .finally(() => setLoading(false));
  }, []);

  const accentValid = PDF_HEX_COLOR_RE.test(settings.accentColor);
  const secondaryValid = PDF_HEX_COLOR_RE.test(settings.secondaryColor);

  async function save() {
    if (!accentValid) {
      toast.error("Couleur principale invalide (format #RRGGBB)");
      return;
    }
    if (!secondaryValid) {
      toast.error("Couleur secondaire invalide (format #RRGGBB)");
      return;
    }
    setSaving(true);
    try {
      const saved = await apiSavePdfSettings({
        ...settings,
        accentColor: settings.accentColor.toLowerCase(),
        secondaryColor: settings.secondaryColor.toLowerCase(),
      });
      setProfile(saved);
      setSettings(resolvePdfSettings(saved.pdfSettings));
      setDirty(false);
      toast.success("Apparence des PDF enregistrée");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Palette className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-3xl font-bold">Apparence des PDF</h1>
            <p className="mt-1 max-w-2xl text-muted-foreground">
              Choisissez le style final, les couleurs, la police, la mise en
              page et les informations à afficher dans tous vos PDF. L'aperçu se
              met à jour en temps réel.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/settings">
              <ImageIcon className="h-4 w-4" /> Gérer les logos
            </Link>
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            <Save className="h-4 w-4" />
            {saving
              ? "Enregistrement…"
              : dirty
                ? "Enregistrer *"
                : "Enregistrer"}
          </Button>
        </div>
      </div>

      <PdfAppearanceSettings
        settings={settings}
        profile={profile}
        onChange={(next) => {
          setSettings(next);
          setDirty(true);
        }}
      />
    </div>
  );
}

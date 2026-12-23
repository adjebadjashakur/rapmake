import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  Download,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import {
  apiBackupUrl,
  apiDeleteLogo,
  apiGetProfile,
  apiLogoUrl,
  apiRestoreBackup,
  apiSaveProfile,
  apiUploadLogo,
  type LogoKind,
  type Profile,
  type ProfileInput,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader } from "@/components/Loader";
import { ConfirmDialog } from "@/components/Modal";
import {
  readReminderSettings,
  writeReminderSettings,
  type ReminderSettings,
} from "@/lib/reminders";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Paramètres du stage — rapMake" },
      {
        name: "description",
        content: "Vos informations de stagiaire utilisées dans les PDF.",
      },
      { property: "og:title", content: "Paramètres du stage — rapMake" },
      {
        property: "og:description",
        content: "Vos informations de stagiaire utilisées dans les PDF.",
      },
    ],
  }),
  component: SettingsPage,
});

const FIELDS: [keyof ProfileInput, string, string?][] = [
  ["firstName", "Prénom"],
  ["lastName", "Nom"],
  ["email", "Email", "email"],
  ["phone", "Téléphone"],
  ["school", "Établissement"],
  ["diploma", "Formation / diplôme"],
  ["weeklyHours", "Durée hebdomadaire (h)", "number"],
  ["targetHours", "Objectif d'heures", "number"],
  ["company", "Entreprise"],
  ["service", "Service"],
  ["position", "Poste / Fonction"],
  ["supervisor", "Maître de stage"],
  ["pedagogicalTutor", "Tuteur pédagogique"],
  ["startDate", "Date de début", "date"],
  ["endDate", "Date de fin", "date"],
];

const TEXT_FIELDS: {
  key: keyof ProfileInput;
  label: string;
  placeholder?: string;
}[] = [
  { key: "subject", label: "Sujet du stage" },
  { key: "project", label: "Projet informatique" },
  {
    key: "remotePolicy",
    label: "Politique de télétravail",
    placeholder:
      "Ex. : télétravail possible 1 jour par semaine, accord du maître de stage…",
  },
];

const LOGO_META: Record<LogoKind, { title: string; description: string }> = {
  school: {
    title: "Logo de l'établissement",
    description: "Affiché sur la page de garde et l'en-tête des PDF.",
  },
  company: {
    title: "Logo de l'entreprise",
    description: "Affiché sur la page de garde et l'en-tête des PDF.",
  },
};

const MAX_LOGO_SIZE = 2 * 1024 * 1024;

type FormValues = Record<string, string>;

function profileToForm(profile: Profile | null): FormValues {
  const values: FormValues = {};
  const keys: string[] = [
    ...FIELDS.map(([key]) => key),
    ...TEXT_FIELDS.map((item) => item.key),
  ];
  for (const key of keys) {
    const raw = profile
      ? (profile as unknown as Record<string, unknown>)[key]
      : "";
    values[key] = raw === null || raw === undefined ? "" : String(raw);
  }
  return values;
}

function SettingsPage() {
  const [form, setForm] = useState<FormValues>(() => profileToForm(null));
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [backupToRestore, setBackupToRestore] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState<LogoKind | null>(null);
  const [reminders, setReminders] = useState<ReminderSettings>({
    enabled: false,
    time: "17:00",
    weekdays: [1, 2, 3, 4, 5],
  });
  const [notificationPermission, setNotificationPermission] =
    useState("indisponible");

  useEffect(() => {
    apiGetProfile()
      .then((loaded) => {
        setProfile(loaded);
        setForm(profileToForm(loaded));
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Erreur"),
      )
      .finally(() => setLoading(false));
    setReminders(readReminderSettings());
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const dateRangeError =
    form["startDate"] && form["endDate"] && form["startDate"] > form["endDate"]
      ? "La date de fin doit être postérieure ou égale à la date de début."
      : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (dateRangeError) {
      toast.error(dateRangeError);
      return;
    }
    setSaving(true);
    writeReminderSettings(reminders);
    try {
      const payload: Record<string, unknown> = { ...form };
      for (const key of ["weeklyHours", "targetHours"] as const) {
        const raw = (form[key] ?? "").trim();
        payload[key] = raw === "" ? null : Number(raw);
      }
      const saved = await apiSaveProfile(payload as unknown as ProfileInput);
      setProfile(saved);
      setForm(profileToForm(saved));
      toast.success("Informations enregistrées");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  async function uploadLogo(kind: LogoKind, file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Format de logo non autorisé (PNG ou JPEG uniquement)");
      return;
    }
    if (file.size > MAX_LOGO_SIZE) {
      toast.error("Logo trop volumineux (2 Mo maximum)");
      return;
    }
    setUploadingLogo(kind);
    try {
      const updated = await apiUploadLogo(kind, file);
      setProfile(updated);
      toast.success(
        kind === "company"
          ? "Logo de l'entreprise enregistré"
          : "Logo de l'établissement enregistré",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de l'envoi du logo",
      );
    } finally {
      setUploadingLogo(null);
    }
  }

  async function removeLogo(kind: LogoKind) {
    setUploadingLogo(kind);
    try {
      const updated = await apiDeleteLogo(kind);
      if (updated && "updatedAt" in updated) {
        setProfile(updated);
      } else {
        setProfile(await apiGetProfile());
      }
      toast.success("Logo supprimé");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de la suppression",
      );
    } finally {
      setUploadingLogo(null);
    }
  }

  function requestRestore(file: File | undefined) {
    if (!file) return;
    setBackupToRestore(file);
  }

  async function restoreFromFile() {
    if (!backupToRestore) return;
    setRestoring(true);
    try {
      const text = await backupToRestore.text();
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        throw new Error("Le fichier sélectionné n'est pas un JSON valide");
      }
      const result = await apiRestoreBackup(payload);
      const loaded = await apiGetProfile();
      setProfile(loaded);
      setForm(profileToForm(loaded));
      setBackupToRestore(null);
      const parts = [
        `${result.reportsRestored} rapport(s)`,
        `${result.attachmentsRestored} pièce(s) jointe(s)`,
        `${result.projectsRestored} projet(s)`,
        `${result.templatesRestored} modèle(s)`,
        `${result.stageDocumentsRestored} document(s) de stage`,
      ];
      if (result.signatureRestored > 0) parts.push("signature du stagiaire");
      if (result.supervisorSignatureRestored > 0)
        parts.push("signature du maître de stage");
      toast.success(`Sauvegarde restaurée : ${parts.join(", ")}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de la restauration",
      );
    } finally {
      setRestoring(false);
    }
  }

  const set =
    (key: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((previous) => ({ ...previous, [key]: e.target.value }));

  async function toggleReminder(enabled: boolean) {
    if (
      enabled &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    }
    setReminders((previous) => ({ ...previous, enabled }));
  }

  function toggleWeekday(day: number) {
    setReminders((previous) => ({
      ...previous,
      weekdays: previous.weekdays.includes(day)
        ? previous.weekdays.filter((item) => item !== day)
        : [...previous.weekdays, day].sort(),
    }));
  }

  if (loading) return <Loader />;

  return (
    <>
      <form onSubmit={save} className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Paramètres du stage</h1>
          <p className="text-muted-foreground">
            Ces informations sont reprises automatiquement dans vos rapports PDF
            et votre dossier de stage.
          </p>
        </div>
        <div className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2">
          {FIELDS.map(([key, label, type]) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                type={type ?? "text"}
                min={
                  key === "endDate"
                    ? form["startDate"] || undefined
                    : key === "weeklyHours" || key === "targetHours"
                      ? 1
                      : undefined
                }
                aria-invalid={key === "endDate" && Boolean(dateRangeError)}
                aria-describedby={
                  key === "endDate" && dateRangeError
                    ? "endDate-error"
                    : undefined
                }
                value={form[key] ?? ""}
                onChange={set(key)}
              />
              {key === "endDate" && dateRangeError && (
                <p
                  id="endDate-error"
                  className="text-sm font-medium text-destructive"
                >
                  {dateRangeError}
                </p>
              )}
            </div>
          ))}
          {TEXT_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={field.key}>{field.label}</Label>
              <Textarea
                id={field.key}
                rows={field.key === "remotePolicy" ? 4 : 2}
                placeholder={field.placeholder}
                value={form[field.key] ?? ""}
                onChange={set(field.key)}
              />
            </div>
          ))}
        </div>

        <section className="rounded-3xl border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">Logos des PDF</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Ajoutez les logos de votre établissement et de votre entreprise
                (PNG ou JPEG, 2 Mo maximum).
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(["school", "company"] as const).map((kind) => {
              const meta = LOGO_META[kind];
              const path =
                kind === "school" ? profile?.schoolLogo : profile?.companyLogo;
              const hasLogo = Boolean(path);
              const uploading = uploadingLogo === kind;
              return (
                <div
                  key={kind}
                  className="flex flex-col gap-4 rounded-2xl border bg-background/60 p-4 sm:flex-row sm:items-center"
                >
                  {hasLogo ? (
                    <img
                      src={`${apiLogoUrl(kind)}?v=${encodeURIComponent(profile?.updatedAt ?? "")}`}
                      alt={meta.title}
                      className="h-20 w-20 shrink-0 rounded-xl border bg-white object-contain p-2"
                    />
                  ) : (
                    <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-dashed text-muted-foreground">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{meta.title}</div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {meta.description}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" size="sm" asChild>
                        <label className="cursor-pointer">
                          <Upload className="h-4 w-4" />
                          {uploading
                            ? "Envoi…"
                            : hasLogo
                              ? "Remplacer"
                              : "Ajouter"}
                          <input
                            type="file"
                            accept="image/png,image/jpeg"
                            className="sr-only"
                            disabled={uploading}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              void uploadLogo(kind, file);
                            }}
                          />
                        </label>
                      </Button>
                      {hasLogo && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={uploading}
                          onClick={() => void removeLogo(kind)}
                        >
                          <Trash2 className="h-4 w-4" /> Supprimer
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Bell className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold">Rappels de saisie</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Recevez un rappel les jours choisis si aucun rapport n’a encore
                été créé.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={reminders.enabled}
                onChange={(event) => void toggleReminder(event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Activer
            </label>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-[180px_1fr]">
            <div>
              <Label htmlFor="reminder-time">Heure du rappel</Label>
              <Input
                id="reminder-time"
                type="time"
                value={reminders.time}
                onChange={(event) =>
                  setReminders((previous) => ({
                    ...previous,
                    time: event.target.value,
                  }))
                }
                className="mt-1"
              />
            </div>
            <fieldset>
              <legend className="text-sm font-semibold">Jours concernés</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Lun", "Mar", "Mer", "Jeu", "Ven"].map((label, index) => {
                  const day = index + 1;
                  const checked = reminders.weekdays.includes(day);
                  return (
                    <label
                      key={day}
                      className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-medium ${checked ? "border-primary/30 bg-primary/10 text-primary" : "text-muted-foreground"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleWeekday(day)}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Le rappel s’affiche lorsque l’application est ouverte après l’heure
            choisie. Notifications système : {notificationPermission}.
          </p>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-card p-6 shadow-sm">
          <div>
            <h2 className="font-bold">Sauvegarder mes données</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Téléchargez vos rapports, pièces jointes, projets, signature,
              chapitres personnalisés, modèles, logos et dossier de stage dans
              une archive JSON que vous pourrez conserver.
            </p>
          </div>
          <Button variant="outline" asChild>
            <a href={apiBackupUrl()} download>
              <Download /> Télécharger la sauvegarde
            </a>
          </Button>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-destructive/30 bg-card p-6 shadow-sm">
          <div>
            <h2 className="font-bold">Restaurer une sauvegarde</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Importez un fichier JSON exporté par rapMake. Les données
              actuelles seront entièrement remplacées.
            </p>
            <p className="mt-1 max-w-xl text-xs text-muted-foreground">
              Profil, logos, signatures, projets, rapports, pièces jointes,
              modèles et dossier de stage.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent">
            <RotateCcw className="h-4 w-4" />
            {restoring ? "Restauration…" : "Choisir un fichier"}
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              disabled={restoring}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                requestRestore(file);
              }}
            />
          </label>
        </section>
        <Button type="submit" disabled={saving}>
          {saving ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>
      <ConfirmDialog
        open={!!backupToRestore}
        title="Restaurer cette sauvegarde ?"
        description={
          backupToRestore
            ? `Le fichier « ${backupToRestore.name} » remplacera toutes vos données actuelles (profil, logos, signature, projets, rapports, pièces jointes, modèles et dossier de stage). Cette action est irréversible.`
            : undefined
        }
        confirmLabel="Restaurer la sauvegarde"
        onClose={() => {
          if (!restoring) setBackupToRestore(null);
        }}
        onConfirm={restoreFromFile}
      />
    </>
  );
}

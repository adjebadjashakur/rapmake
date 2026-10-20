import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bell, Download } from "lucide-react";
import {
  apiBackupUrl,
  apiGetProfile,
  apiSaveProfile,
  type Profile,
  type ProfileInput,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader } from "@/components/Loader";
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
  ["company", "Entreprise"],
  ["service", "Service"],
  ["position", "Poste / Fonction"],
  ["supervisor", "Maître de stage"],
  ["startDate", "Date de début", "date"],
  ["endDate", "Date de fin", "date"],
];

const TEXT_FIELDS: (keyof ProfileInput)[] = ["subject", "project"];

type FormValues = Record<string, string>;

function profileToForm(profile: Profile | null): FormValues {
  const values: FormValues = {};
  for (const key of [
    ...FIELDS.map(([key]) => key),
    ...TEXT_FIELDS,
  ] as string[]) {
    values[key] = ((profile?.[key as keyof Profile] ?? "") as string) ?? "";
  }
  return values;
}

function SettingsPage() {
  const [form, setForm] = useState<FormValues>(() => profileToForm(null));
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reminders, setReminders] = useState<ReminderSettings>({
    enabled: false,
    time: "17:00",
    weekdays: [1, 2, 3, 4, 5],
  });
  const [notificationPermission, setNotificationPermission] =
    useState("indisponible");

  useEffect(() => {
    apiGetProfile()
      .then((profile) => setForm(profileToForm(profile)))
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Erreur"),
      )
      .finally(() => setLoading(false));
    setReminders(readReminderSettings());
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    writeReminderSettings(reminders);
    try {
      const saved = await apiSaveProfile(form as unknown as ProfileInput);
      setForm(profileToForm(saved));
      toast.success("Informations enregistrées");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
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
    <form onSubmit={save} className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Paramètres du stage</h1>
        <p className="text-muted-foreground">
          Ces informations sont reprises automatiquement dans vos rapports PDF.
        </p>
      </div>
      <div className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2">
        {FIELDS.map(([key, label, type]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={key}>{label}</Label>
            <Input
              id={key}
              type={type ?? "text"}
              value={form[key] ?? ""}
              onChange={set(key)}
            />
          </div>
        ))}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="subject">Sujet du stage</Label>
          <Textarea
            id="subject"
            rows={2}
            value={form["subject"] ?? ""}
            onChange={set("subject")}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="project">Projet informatique</Label>
          <Textarea
            id="project"
            rows={2}
            value={form["project"] ?? ""}
            onChange={set("project")}
          />
        </div>
      </div>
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
            Téléchargez vos rapports et pièces jointes dans une archive JSON que
            vous pourrez conserver.
          </p>
        </div>
        <Button variant="outline" asChild>
          <a href={apiBackupUrl()} download>
            <Download /> Télécharger la sauvegarde
          </a>
        </Button>
      </section>
      <Button type="submit" disabled={saving}>
        {saving ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}

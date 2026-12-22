import { useEffect, useRef, useState } from "react";
import { BookmarkPlus, Check, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  apiCreateTemplate,
  apiDeleteTemplate,
  apiGetTemplates,
  type ReportInput,
  type ReportStatus,
  type ReportTemplate,
} from "@/lib/api";
import { DEFAULT_TASKS, DEFAULT_TECHS } from "@/lib/report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ReportForm({
  initial,
  onSubmit,
  saving,
  onAutoSave,
  onDateChange,
  onChangeReport,
  submitDisabled,
}: {
  initial: ReportInput;
  onSubmit: (report: ReportInput) => void | Promise<void>;
  saving?: boolean;
  onAutoSave?: (report: ReportInput) => Promise<void>;
  onDateChange?: (date: string) => void;
  onChangeReport?: (report: ReportInput) => void;
  submitDisabled?: boolean;
}) {
  const [report, setReport] = useState<ReportInput>(initial);
  const [dirty, setDirty] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [showTemplateSave, setShowTemplateSave] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const latestReport = useRef(report);
  const autoSaveQueue = useRef<Promise<void>>(Promise.resolve());
  latestReport.current = report;

  useEffect(() => {
    let active = true;
    apiGetTemplates()
      .then((items) => {
        if (active) setTemplates(items);
      })
      .catch((error) => {
        toast.error(
          error instanceof Error
            ? error.message
            : "Impossible de charger les modèles",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!onAutoSave || !dirty || saving) return;
    const snapshot = JSON.stringify(report);
    const timer = window.setTimeout(() => {
      setAutoSaveState("saving");
      autoSaveQueue.current = autoSaveQueue.current
        .catch(() => undefined)
        .then(async () => {
          await onAutoSave(report);
          if (JSON.stringify(latestReport.current) === snapshot) {
            setDirty(false);
            setAutoSaveState("saved");
          }
        })
        .catch(() => setAutoSaveState("error"));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [report, dirty, onAutoSave, saving]);

  const set = <K extends keyof ReportInput>(key: K, value: ReportInput[K]) => {
    const next = { ...latestReport.current, [key]: value };
    setReport(next);
    onChangeReport?.(next);
    setDirty(true);
    setAutoSaveState("idle");
    if (key === "reportDate") onDateChange?.(value as string);
  };

  async function saveTemplate() {
    const name = templateName.trim();
    if (!name) return;
    try {
      const template = await apiCreateTemplate({
        name,
        tasks: report.tasks,
        technologies: report.technologies,
      });
      setTemplates((previous) => [template, ...previous]);
      setSelectedTemplateId(template.id);
      setTemplateName("");
      setShowTemplateSave(false);
      toast.success("Modèle enregistré");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de l'enregistrement",
      );
    }
  }

  function applyTemplate(id: string) {
    setSelectedTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    const next = {
      ...latestReport.current,
      tasks: [...template.tasks],
      technologies: [...template.technologies],
    };
    setReport(next);
    onChangeReport?.(next);
    setDirty(true);
    setAutoSaveState("idle");
  }

  async function deleteTemplate() {
    if (!selectedTemplateId) return;
    try {
      await apiDeleteTemplate(selectedTemplateId);
      setTemplates((previous) =>
        previous.filter((item) => item.id !== selectedTemplateId),
      );
      setSelectedTemplateId("");
      toast.success("Modèle supprimé");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de la suppression",
      );
    }
  }

  const txt = (key: keyof ReportInput) => ({
    value: (report[key] as string) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, e.target.value as ReportInput[typeof key]),
  });

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setDirty(false);
        setAutoSaveState("idle");
        await autoSaveQueue.current.catch(() => undefined);
        await onSubmit({
          ...report,
          startTime: report.startTime || null,
          endTime: report.endTime || null,
        });
      }}
      className="space-y-6"
    >
      <section className="rounded-2xl border bg-card p-4 sm:flex sm:items-end sm:gap-4">
        <div className="min-w-0 flex-1">
          <Label htmlFor="report-template">Modèles rapides</Label>
          <select
            id="report-template"
            value={selectedTemplateId}
            onChange={(event) => applyTemplate(event.target.value)}
            className="mt-1 h-10 w-full rounded-xl border bg-background px-3 text-sm sm:max-w-md"
          >
            <option value="">
              Choisir un modèle de tâches et technologies
            </option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            Modèles enregistrés dans votre espace.
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowTemplateSave((open) => !open)}
            disabled={!report.tasks.length && !report.technologies.length}
          >
            <BookmarkPlus /> Enregistrer comme modèle
          </Button>
          {selectedTemplateId && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void deleteTemplate()}
              aria-label="Supprimer le modèle sélectionné"
            >
              <Trash2 />
            </Button>
          )}
        </div>
        {showTemplateSave && (
          <div className="mt-3 flex gap-2 sm:mt-0 sm:w-72">
            <Input
              aria-label="Nom du modèle"
              autoFocus
              value={templateName}
              onChange={(event) => setTemplateName(event.target.value)}
              placeholder="Ex. : Développement web"
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void saveTemplate();
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              onClick={() => void saveTemplate()}
              disabled={!templateName.trim()}
            >
              Enregistrer
            </Button>
          </div>
        )}
      </section>

      <Card title="Informations générales">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date *">
            <Input type="date" required {...txt("reportDate")} />
          </Field>
          <Field label="Heure de début">
            <Input type="time" {...txt("startTime")} />
          </Field>
          <Field label="Heure de fin">
            <Input type="time" {...txt("endTime")} />
          </Field>
        </div>
      </Card>

      <Card title="Mise à jour clé">
        <Input
          placeholder="Qu'est-ce qui a été principalement réalisé aujourd'hui ?"
          {...txt("keyUpdate")}
        />
      </Card>

      <Card title="Résumé du travail">
        <Textarea
          rows={5}
          placeholder="Décrivez le travail effectué aujourd'hui…"
          {...txt("summary")}
        />
      </Card>

      <Card title="Tâches réalisées">
        <ChipPicker
          options={DEFAULT_TASKS}
          value={report.tasks}
          onChange={(v) => set("tasks", v)}
          placeholder="Ajouter une tâche"
        />
      </Card>

      <Card title="Technologies utilisées">
        <ChipPicker
          options={DEFAULT_TECHS}
          value={report.technologies}
          onChange={(v) => set("technologies", v)}
          placeholder="Ajouter une technologie"
        />
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Difficultés rencontrées">
          <Textarea
            rows={4}
            placeholder="Ex. : erreur de connexion à la base de données…"
            {...txt("difficulties")}
          />
        </Card>
        <Card title="Solutions / apprentissages">
          <Textarea
            rows={4}
            placeholder="Ex. : correction de la configuration…"
            {...txt("solutions")}
          />
        </Card>
      </div>

      <Card title="Travail prévu pour demain">
        <Textarea rows={3} {...txt("tomorrowPlan")} />
      </Card>

      <Card title="Avez-vous besoin d'un support ou d'aide ?">
        <div className="flex gap-2">
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              type="button"
              variant={report.needsHelp === value ? "default" : "outline"}
              onClick={() => set("needsHelp", value)}
            >
              {value ? "Oui" : "Non"}
            </Button>
          ))}
        </div>
        {report.needsHelp && (
          <Textarea
            className="mt-3"
            rows={3}
            placeholder="Détails supplémentaires"
            {...txt("helpDetails")}
          />
        )}
      </Card>

      <Card title="Commentaires supplémentaires">
        <Textarea rows={3} {...txt("comments")} />
      </Card>

      <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-3 border-t bg-background/95 px-2 py-4 backdrop-blur">
        {onAutoSave && (
          <span
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            role="status"
            aria-live="polite"
          >
            {autoSaveState === "saving" ? (
              "Sauvegarde…"
            ) : autoSaveState === "saved" ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" /> Modifications
                sauvegardées
              </>
            ) : autoSaveState === "error" ? (
              "Sauvegarde automatique échouée — enregistrez manuellement"
            ) : dirty ? (
              "Modifications en attente…"
            ) : (
              "Sauvegarde automatique active"
            )}
          </span>
        )}
        <Label className="text-sm text-muted-foreground">Statut</Label>
        <select
          value={report.status}
          onChange={(e) => set("status", e.target.value as ReportStatus)}
          className="h-9 rounded-md border bg-card px-3 text-sm"
        >
          <option value="brouillon">Brouillon</option>
          <option value="termine">Terminé</option>
          <option value="archive">Archivé</option>
        </select>
        <Button
          type="submit"
          className="ml-auto"
          disabled={saving || autoSaveState === "saving" || submitDisabled}
        >
          {saving ? "Enregistrement…" : "Enregistrer le rapport"}
        </Button>
      </div>
    </form>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h3 className="mb-3 text-lg font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function ChipPicker({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
}) {
  const [custom, setCustom] = useState("");
  const all = Array.from(new Set([...options, ...value]));
  const toggle = (option: string) =>
    onChange(
      value.includes(option)
        ? value.filter((v) => v !== option)
        : [...value, option],
    );
  const add = () => {
    const entry = custom.trim();
    if (entry && !value.includes(entry)) onChange([...value, entry]);
    setCustom("");
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {all.map((option) => {
          const active = value.includes(option);
          return (
            <button
              type="button"
              key={option}
              onClick={() => toggle(option)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background hover:bg-muted"
              }`}
            >
              {option}
              {active && !options.includes(option) && <X className="h-3 w-3" />}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <Input
          value={custom}
          placeholder={placeholder}
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

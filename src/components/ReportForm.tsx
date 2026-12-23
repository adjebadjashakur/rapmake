import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookmarkPlus, Check, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  apiCreateTemplate,
  apiDeleteTemplate,
  apiGetTemplates,
  apiSignatureUrl,
  apiSupervisorSignatureUrl,
  type Project,
  type Profile,
  type ReportInput,
  type ReportStatus,
  type ReportTemplate,
} from "@/lib/api";
import { DEFAULT_TASKS, DEFAULT_TECHS } from "@/lib/report";
import { fullName } from "@/lib/format";
import {
  resolveReportConfig,
  type ReportChapter,
  type ReportConfig,
} from "@/lib/reportConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/Modal";

function normalizeReport(report: ReportInput): ReportInput {
  return {
    ...report,
    projectId: report.projectId ?? null,
    tasks: report.tasks ?? [],
    technologies: report.technologies ?? [],
    customFields: report.customFields ?? {},
    includeSignature: report.includeSignature ?? false,
    signerName: report.signerName ?? null,
    signerRole: report.signerRole ?? null,
    signatureDate: report.signatureDate ?? null,
    includeSupervisorSignature: report.includeSupervisorSignature ?? false,
    supervisorSignerName: report.supervisorSignerName ?? null,
    supervisorSignerRole: report.supervisorSignerRole ?? null,
    supervisorSignatureDate: report.supervisorSignatureDate ?? null,
  };
}

export function ReportForm({
  initial,
  onSubmit,
  saving,
  onAutoSave,
  onDateChange,
  onChangeReport,
  submitDisabled,
  reportConfig,
  projects = [],
  profile,
}: {
  initial: ReportInput;
  onSubmit: (report: ReportInput) => void | Promise<void>;
  saving?: boolean;
  onAutoSave?: (report: ReportInput) => Promise<void>;
  onDateChange?: (date: string) => void;
  onChangeReport?: (report: ReportInput) => void;
  submitDisabled?: boolean;
  reportConfig?: ReportConfig | null | undefined;
  projects?: Project[];
  profile?: Profile | null;
}) {
  const [report, setReport] = useState<ReportInput>(() =>
    normalizeReport(initial),
  );
  const [dirty, setDirty] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [showTemplateSave, setShowTemplateSave] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(false);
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
    if (!onAutoSave || !dirty || saving || submitDisabled) return;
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
  }, [report, dirty, onAutoSave, saving, submitDisabled]);

  const commit = (next: ReportInput, notifyDate = false) => {
    latestReport.current = next;
    setReport(next);
    onChangeReport?.(next);
    setDirty(true);
    setAutoSaveState("idle");
    if (notifyDate) onDateChange?.(next.reportDate);
  };

  const set = <K extends keyof ReportInput>(key: K, value: ReportInput[K]) => {
    const current = latestReport.current;
    const next = { ...current, [key]: value };
    if (key === "reportDate") {
      const currentSignatureDate = current.signatureDate?.trim();
      if (
        !currentSignatureDate ||
        currentSignatureDate === current.reportDate
      ) {
        next.signatureDate = value as string;
      }
      const currentSupervisorSignatureDate =
        current.supervisorSignatureDate?.trim();
      if (
        !currentSupervisorSignatureDate ||
        currentSupervisorSignatureDate === current.reportDate
      ) {
        next.supervisorSignatureDate = value as string;
      }
      commit(next, true);
      return;
    }
    commit(next);
  };

  function setCustomField(id: string, value: string | string[]) {
    const current = latestReport.current;
    const customFields = { ...(current.customFields ?? {}) };
    const empty = value === "" || (Array.isArray(value) && value.length === 0);
    if (empty) delete customFields[id];
    else customFields[id] = value;
    commit({ ...current, customFields });
  }

  function toggleSignature(enabled: boolean) {
    const current = latestReport.current;
    if (!enabled) {
      commit({ ...current, includeSignature: false });
      return;
    }
    const next = { ...current, includeSignature: true };
    if (!next.signerName?.trim()) {
      next.signerName =
        profile?.signatureName?.trim() || fullName(profile) || null;
    }
    if (!next.signerRole?.trim()) {
      next.signerRole =
        profile?.signatureRole?.trim() || profile?.position?.trim() || null;
    }
    if (!next.signatureDate?.trim()) {
      next.signatureDate = next.reportDate;
    }
    commit(next);
  }

  function toggleSupervisorSignature(enabled: boolean) {
    const current = latestReport.current;
    if (!enabled) {
      commit({ ...current, includeSupervisorSignature: false });
      return;
    }
    const next = { ...current, includeSupervisorSignature: true };
    if (!next.supervisorSignerName?.trim()) {
      next.supervisorSignerName =
        profile?.supervisorSignatureName?.trim() ||
        profile?.supervisor?.trim() ||
        null;
    }
    if (!next.supervisorSignerRole?.trim()) {
      next.supervisorSignerRole =
        profile?.supervisorSignatureRole?.trim() || "Maître de stage";
    }
    if (!next.supervisorSignatureDate?.trim()) {
      next.supervisorSignatureDate = next.reportDate;
    }
    commit(next);
  }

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
    commit({
      ...latestReport.current,
      tasks: [...template.tasks],
      technologies: [...template.technologies],
    });
  }

  async function deleteTemplate(): Promise<boolean> {
    if (!selectedTemplateId) return true;
    try {
      await apiDeleteTemplate(selectedTemplateId);
      setTemplates((previous) =>
        previous.filter((item) => item.id !== selectedTemplateId),
      );
      setSelectedTemplateId("");
      toast.success("Modèle supprimé");
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Échec de la suppression",
      );
      return false;
    }
  }

  const txt = (key: keyof ReportInput) => ({
    value: (report[key] as string) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, e.target.value as ReportInput[typeof key]),
  });

  const config = resolveReportConfig(reportConfig);
  const enabledChapters = config.chapters.filter((chapter) => chapter.enabled);
  const needsHelpEnabled = enabledChapters.some(
    (chapter) => chapter.id === "needsHelp",
  );
  const visibleChapters = enabledChapters.filter(
    (chapter) =>
      !(chapter.id === "helpDetails" && needsHelpEnabled && !report.needsHelp),
  );
  const selectedProject = projects.find(
    (project) => project.id === report.projectId,
  );
  const hasUnknownProject = Boolean(report.projectId) && !selectedProject;

  const renderCustomField = (chapter: ReportChapter) => {
    const raw = report.customFields?.[chapter.id];
    if (chapter.type === "list") {
      const list = Array.isArray(raw)
        ? raw.map((entry) => String(entry))
        : typeof raw === "string" && raw.trim()
          ? raw
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean)
          : [];
      return (
        <ChipPicker
          options={[]}
          value={list}
          onChange={(value) => setCustomField(chapter.id, value)}
          placeholder="Ajouter un élément"
        />
      );
    }
    const text = Array.isArray(raw)
      ? raw.join(", ")
      : typeof raw === "string"
        ? raw
        : "";
    if (chapter.type === "text") {
      return (
        <Input
          value={text}
          placeholder="Texte…"
          onChange={(event) => setCustomField(chapter.id, event.target.value)}
        />
      );
    }
    return (
      <Textarea
        rows={4}
        value={text}
        placeholder="Description…"
        onChange={(event) => setCustomField(chapter.id, event.target.value)}
      />
    );
  };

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
              onClick={() => setConfirmDeleteTemplate(true)}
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date *">
            <Input type="date" required {...txt("reportDate")} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Projet associé">
              <select
                value={report.projectId ?? ""}
                onChange={(event) =>
                  set("projectId", event.target.value || null)
                }
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
              >
                <option value="">Aucun projet (général)</option>
                {projects.map((project) => (
                  <option
                    key={project.id}
                    value={project.id}
                    disabled={
                      project.archived && project.id !== report.projectId
                    }
                  >
                    {project.name}
                    {project.code ? ` (${project.code})` : ""}
                    {project.archived ? " — archivé" : ""}
                  </option>
                ))}
                {hasUnknownProject && report.projectId && (
                  <option value={report.projectId}>Projet actuel</option>
                )}
              </select>
            </Field>
            {selectedProject && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: selectedProject.color }}
                  aria-hidden="true"
                />
                {selectedProject.description || "Rapport rattaché à ce projet"}
              </p>
            )}
          </div>
          <Field label="Heure de début">
            <Input type="time" {...txt("startTime")} />
          </Field>
          <Field label="Heure de fin">
            <Input type="time" {...txt("endTime")} />
          </Field>
        </div>
        {projects.length === 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Astuce : créez vos projets dans la{" "}
            <Link
              to="/config"
              className="font-semibold text-primary hover:underline"
            >
              configuration
            </Link>{" "}
            pour associer chaque rapport à un projet.
          </p>
        )}
      </Card>

      {visibleChapters.map((chapter) => {
        const card = (children: React.ReactNode) => (
          <Card key={chapter.id} title={chapter.label}>
            {children}
          </Card>
        );
        switch (chapter.id) {
          case "keyUpdate":
            return card(
              <Input
                placeholder="Qu'est-ce qui a été principalement réalisé aujourd'hui ?"
                {...txt("keyUpdate")}
              />,
            );
          case "summary":
            return card(
              <Textarea
                rows={5}
                placeholder="Décrivez le travail effectué aujourd'hui…"
                {...txt("summary")}
              />,
            );
          case "tasks":
            return card(
              <ChipPicker
                options={DEFAULT_TASKS}
                value={report.tasks}
                onChange={(value) => set("tasks", value)}
                placeholder="Ajouter une tâche"
              />,
            );
          case "technologies":
            return card(
              <ChipPicker
                options={DEFAULT_TECHS}
                value={report.technologies}
                onChange={(value) => set("technologies", value)}
                placeholder="Ajouter une technologie"
              />,
            );
          case "difficulties":
            return card(
              <Textarea
                rows={4}
                placeholder="Ex. : erreur de connexion à la base de données…"
                {...txt("difficulties")}
              />,
            );
          case "solutions":
            return card(
              <Textarea
                rows={4}
                placeholder="Ex. : correction de la configuration…"
                {...txt("solutions")}
              />,
            );
          case "tomorrowPlan":
            return card(<Textarea rows={3} {...txt("tomorrowPlan")} />);
          case "needsHelp":
            return card(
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
              </div>,
            );
          case "helpDetails":
            return card(
              <Textarea
                rows={3}
                placeholder="Détails supplémentaires"
                {...txt("helpDetails")}
              />,
            );
          case "comments":
            return card(<Textarea rows={3} {...txt("comments")} />);
          default:
            if (chapter.id.startsWith("custom_")) {
              return card(renderCustomField(chapter));
            }
            return null;
        }
      })}

      <SignatureCard
        title="Signature électronique — Stagiaire"
        description="Ajoute l’image de votre signature, le nom, la fonction et la date dans les visas du PDF et les exports du rapport."
        include={report.includeSignature}
        checkboxId="include-signature"
        onToggle={toggleSignature}
        imageUrl={
          profile?.signatureImage ? apiSignatureUrl(profile.updatedAt) : null
        }
        imageAlt="Signature électronique du stagiaire"
        configLinkLabel="Configurer ma signature →"
      >
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Nom du signataire">
            <Input placeholder="Nom et prénom" {...txt("signerName")} />
          </Field>
          <Field label="Fonction">
            <Input placeholder="Poste ou rôle" {...txt("signerRole")} />
          </Field>
          <Field label="Date de signature">
            <Input type="date" {...txt("signatureDate")} />
          </Field>
        </div>
      </SignatureCard>

      <SignatureCard
        title="Signature électronique — Maître de stage"
        description="Ajoute l’image de la signature du maître de stage, son nom, sa fonction et la date dans les visas du PDF et les exports du rapport."
        include={report.includeSupervisorSignature}
        checkboxId="include-supervisor-signature"
        onToggle={toggleSupervisorSignature}
        imageUrl={
          profile?.supervisorSignatureImage
            ? apiSupervisorSignatureUrl(profile.updatedAt)
            : null
        }
        imageAlt="Signature électronique du maître de stage"
        configLinkLabel="Configurer la signature du maître de stage →"
      >
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Nom du maître de stage">
            <Input
              placeholder="Nom et prénom"
              {...txt("supervisorSignerName")}
            />
          </Field>
          <Field label="Fonction">
            <Input
              placeholder="Poste ou rôle"
              {...txt("supervisorSignerRole")}
            />
          </Field>
          <Field label="Date de signature">
            <Input type="date" {...txt("supervisorSignatureDate")} />
          </Field>
        </div>
      </SignatureCard>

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

      <ConfirmDialog
        open={confirmDeleteTemplate}
        title="Supprimer ce modèle ?"
        description="Le modèle de tâches et technologies sera définitivement supprimé. Vos rapports ne sont pas modifiés."
        confirmLabel="Supprimer le modèle"
        onClose={() => setConfirmDeleteTemplate(false)}
        onConfirm={async () => {
          const deleted = await deleteTemplate();
          if (deleted) setConfirmDeleteTemplate(false);
        }}
      />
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

function SignatureCard({
  title,
  description,
  include,
  checkboxId,
  onToggle,
  imageUrl,
  imageAlt,
  configLinkLabel,
  children,
}: {
  title: string;
  description: string;
  include: boolean;
  checkboxId: string;
  onToggle: (enabled: boolean) => void;
  imageUrl: string | null;
  imageAlt: string;
  configLinkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Card title={title}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <label
          htmlFor={checkboxId}
          className="flex cursor-pointer items-start gap-3"
        >
          <input
            id={checkboxId}
            type="checkbox"
            checked={include}
            onChange={(event) => onToggle(event.target.checked)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span>
            <span className="block font-semibold">
              Inclure cette signature électronique
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {description}
            </span>
          </span>
        </label>
        {imageUrl ? (
          <div className="shrink-0 rounded-xl border bg-white p-2">
            <img
              src={imageUrl}
              alt={imageAlt}
              className="h-12 max-w-36 object-contain"
            />
          </div>
        ) : (
          <Link
            to="/config"
            className="shrink-0 text-xs font-semibold text-primary hover:underline"
          >
            {configLinkLabel}
          </Link>
        )}
      </div>
      {include && children}
    </Card>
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

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Check,
  FolderKanban,
  PenLine,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import {
  apiCreateProject,
  apiDeleteProject,
  apiGetProfile,
  apiGetProjects,
  apiSaveProfile,
  apiUpdateProject,
  type Profile,
  type Project,
} from "@/lib/api";
import {
  BUILTIN_REPORT_CHAPTER_ID_SET,
  REPORT_CHAPTER_TYPE_OPTIONS,
  REPORT_CUSTOM_FIELD_ID_RE,
  resolveReportConfig,
  type ReportChapter,
  type ReportChapterType,
} from "@/lib/reportConfig";
import { ConfirmDialog } from "@/components/Modal";
import { Loader } from "@/components/Loader";
import { SignatureSettings } from "@/components/SignatureSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/config")({
  head: () => ({
    meta: [
      { title: "Configuration des rapports — rapMake" },
      {
        name: "description",
        content:
          "Gérez vos projets de stage, les chapitres dynamiques de vos rapports et votre signature électronique.",
      },
      {
        property: "og:title",
        content: "Configuration des rapports — rapMake",
      },
      {
        property: "og:description",
        content:
          "Gérez vos projets de stage, les chapitres dynamiques de vos rapports et votre signature électronique.",
      },
    ],
  }),
  component: ConfigPage,
});

type ProjectFormValues = {
  name: string;
  code: string;
  description: string;
  color: string;
  archived: boolean;
};

const EMPTY_PROJECT: ProjectFormValues = {
  name: "",
  code: "",
  description: "",
  color: "#2563eb",
  archived: false,
};

type PendingConfirm = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<boolean>;
};

function message(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function projectToForm(project: Project): ProjectFormValues {
  return {
    name: project.name,
    code: project.code ?? "",
    description: project.description ?? "",
    color: project.color,
    archived: project.archived,
  };
}

function chapterTypeLabel(type: ReportChapterType): string {
  if (type === "boolean") return "Oui / Non";
  return (
    REPORT_CHAPTER_TYPE_OPTIONS.find((option) => option.value === type)
      ?.label ?? "Texte"
  );
}

function createCustomChapterId(
  label: string,
  chapters: ReportChapter[],
): string {
  const slug =
    label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 24) || "champ";
  const existing = new Set(chapters.map((chapter) => chapter.id));
  let id = `custom_${slug}`;
  let attempt = 1;
  while (existing.has(id) || !REPORT_CUSTOM_FIELD_ID_RE.test(id)) {
    id = `custom_${slug.slice(0, 24)}_${(attempt++).toString(36)}`;
  }
  return id;
}

function ConfigPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [chapters, setChapters] = useState<ReportChapter[]>(
    () => resolveReportConfig(null).chapters,
  );
  const [loading, setLoading] = useState(true);

  const [chaptersDirty, setChaptersDirty] = useState(false);
  const [savingChapters, setSavingChapters] = useState(false);
  const [newChapterLabel, setNewChapterLabel] = useState("");
  const [newChapterType, setNewChapterType] =
    useState<Exclude<ReportChapterType, "boolean">>("textarea");

  const [newProject, setNewProject] =
    useState<ProjectFormValues>(EMPTY_PROJECT);
  const [creatingProject, setCreatingProject] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProject, setEditProject] =
    useState<ProjectFormValues>(EMPTY_PROJECT);
  const [savingProjectId, setSavingProjectId] = useState<string | null>(null);

  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([apiGetProfile(), apiGetProjects()])
      .then(([loadedProfile, loadedProjects]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setProjects(loadedProjects);
        setChapters(resolveReportConfig(loadedProfile?.reportConfig).chapters);
      })
      .catch((error) =>
        toast.error(message(error, "Impossible de charger la configuration")),
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function reloadProjects() {
    setProjects(await apiGetProjects());
  }

  /* ------------------------------- Projets ------------------------------- */

  async function createProject(event: FormEvent) {
    event.preventDefault();
    const name = newProject.name.trim();
    if (!name) {
      toast.error("Le nom du projet est obligatoire");
      return;
    }
    setCreatingProject(true);
    try {
      await apiCreateProject({
        name,
        code: newProject.code.trim() || null,
        description: newProject.description.trim() || null,
        color: newProject.color,
        archived: newProject.archived,
      });
      await reloadProjects();
      setNewProject(EMPTY_PROJECT);
      toast.success("Projet créé");
    } catch (error) {
      toast.error(message(error, "Échec de la création du projet"));
    } finally {
      setCreatingProject(false);
    }
  }

  function startEditProject(project: Project) {
    setEditingProjectId(project.id);
    setEditProject(projectToForm(project));
  }

  async function saveProject(event: FormEvent, id: string) {
    event.preventDefault();
    const name = editProject.name.trim();
    if (!name) {
      toast.error("Le nom du projet est obligatoire");
      return;
    }
    setSavingProjectId(id);
    try {
      await apiUpdateProject(id, {
        name,
        code: editProject.code.trim() || null,
        description: editProject.description.trim() || null,
        color: editProject.color,
        archived: editProject.archived,
      });
      await reloadProjects();
      setEditingProjectId(null);
      toast.success("Projet mis à jour");
    } catch (error) {
      toast.error(message(error, "Échec de la mise à jour du projet"));
    } finally {
      setSavingProjectId(null);
    }
  }

  async function toggleArchived(project: Project) {
    setSavingProjectId(project.id);
    try {
      await apiUpdateProject(project.id, { archived: !project.archived });
      await reloadProjects();
      toast.success(project.archived ? "Projet réactivé" : "Projet archivé");
    } catch (error) {
      toast.error(message(error, "Échec de la mise à jour du projet"));
    } finally {
      setSavingProjectId(null);
    }
  }

  function requestDeleteProject(project: Project) {
    setConfirm({
      title: `Supprimer le projet « ${project.name} » ?`,
      description:
        "Les rapports associés à ce projet sont conservés et repassent sans projet. Cette suppression est définitive.",
      confirmLabel: "Supprimer le projet",
      action: async () => {
        try {
          await apiDeleteProject(project.id);
          await reloadProjects();
          if (editingProjectId === project.id) setEditingProjectId(null);
          toast.success("Projet supprimé");
          return true;
        } catch (error) {
          toast.error(message(error, "Échec de la suppression du projet"));
          return false;
        }
      },
    });
  }

  /* ------------------------------ Chapitres ------------------------------ */

  function updateChapter(index: number, patch: Partial<ReportChapter>) {
    setChapters((previous) =>
      previous.map((chapter, position) =>
        position === index ? { ...chapter, ...patch } : chapter,
      ),
    );
    setChaptersDirty(true);
  }

  function moveChapter(index: number, direction: -1 | 1) {
    const target = index + direction;
    setChapters((previous) => {
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      const [item] = next.splice(index, 1);
      if (!item) return previous;
      next.splice(target, 0, item);
      return next;
    });
    setChaptersDirty(true);
  }

  function addChapter(event: FormEvent) {
    event.preventDefault();
    const label = newChapterLabel.trim();
    if (!label) {
      toast.error("Le titre du chapitre est obligatoire");
      return;
    }
    if (chapters.length >= 40) {
      toast.error("40 chapitres maximum");
      return;
    }
    const chapter: ReportChapter = {
      id: createCustomChapterId(label, chapters),
      label: label.slice(0, 80),
      type: newChapterType,
      enabled: true,
    };
    setChapters((previous) => [...previous, chapter]);
    setNewChapterLabel("");
    setChaptersDirty(true);
    toast.info("Chapitre ajouté : enregistrez pour l’appliquer");
  }

  function requestRemoveChapter(chapter: ReportChapter) {
    setConfirm({
      title: `Supprimer le chapitre « ${chapter.label} » ?`,
      description:
        "Le chapitre ne figurera plus dans le formulaire ni dans les PDF. Les valeurs déjà saisies dans vos rapports restent conservées.",
      confirmLabel: "Supprimer le chapitre",
      action: async () => {
        setChapters((previous) =>
          previous.filter((item) => item.id !== chapter.id),
        );
        setChaptersDirty(true);
        toast.success("Chapitre retiré : enregistrez pour l’appliquer");
        return true;
      },
    });
  }

  function requestResetChapters() {
    setConfirm({
      title: "Réinitialiser les chapitres ?",
      description:
        "L’ordre, les titres, les types et les chapitres personnalisés reviennent à la configuration par défaut. Pensez à enregistrer ensuite.",
      confirmLabel: "Réinitialiser",
      action: async () => {
        setChapters(resolveReportConfig(null).chapters);
        setChaptersDirty(true);
        toast.info("Chapitres réinitialisés : enregistrez pour appliquer");
        return true;
      },
    });
  }

  async function saveChapters() {
    if (chapters.some((chapter) => !chapter.label.trim())) {
      toast.error("Chaque chapitre doit avoir un titre");
      return;
    }
    setSavingChapters(true);
    try {
      const saved = await apiSaveProfile({
        reportConfig: {
          chapters: chapters.map((chapter) => ({
            ...chapter,
            label: chapter.label.trim(),
          })),
        },
      });
      setProfile(saved);
      setChapters(resolveReportConfig(saved.reportConfig).chapters);
      setChaptersDirty(false);
      toast.success("Chapitres du rapport enregistrés");
    } catch (error) {
      toast.error(message(error, "Échec de l’enregistrement des chapitres"));
    } finally {
      setSavingChapters(false);
    }
  }

  if (loading) return <Loader />;

  const enabledChapters = chapters.filter((chapter) => chapter.enabled).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <SlidersHorizontal className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-3xl font-bold">Configuration des rapports</h1>
          <p className="mt-1 max-w-3xl text-muted-foreground">
            Suivez plusieurs projets en parallèle, composez les chapitres de vos
            rapports et ajoutez vos signatures électroniques aux visas des PDF.
          </p>
        </div>
      </div>

      {/* ------------------------------ Projets ------------------------------ */}
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <FolderKanban className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-bold">Projets suivis</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Associez chaque rapport à un projet. Plusieurs rapports peuvent
              être rédigés le même jour pour des projets différents.
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => void createProject(event)}
          className="mt-5 grid gap-4 rounded-2xl border bg-background/60 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_150px_120px_auto]"
        >
          <div className="space-y-1.5">
            <Label htmlFor="project-name">Nom du projet *</Label>
            <Input
              id="project-name"
              value={newProject.name}
              placeholder="Ex. : Application de facturation"
              onChange={(event) =>
                setNewProject((previous) => ({
                  ...previous,
                  name: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-code">Code</Label>
            <Input
              id="project-code"
              value={newProject.code}
              placeholder="FACT"
              maxLength={30}
              onChange={(event) =>
                setNewProject((previous) => ({
                  ...previous,
                  code: event.target.value,
                }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-color">Couleur</Label>
            <div className="flex items-center gap-2">
              <input
                id="project-color"
                type="color"
                value={newProject.color}
                onChange={(event) =>
                  setNewProject((previous) => ({
                    ...previous,
                    color: event.target.value,
                  }))
                }
                className="h-10 w-12 cursor-pointer rounded-lg border bg-background p-1"
              />
              <span className="font-mono text-xs text-muted-foreground">
                {newProject.color}
              </span>
            </div>
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={creatingProject}>
              <Plus className="h-4 w-4" />
              {creatingProject ? "Création…" : "Ajouter"}
            </Button>
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              rows={2}
              value={newProject.description}
              placeholder="Objectifs, périmètre, équipe… (facultatif)"
              onChange={(event) =>
                setNewProject((previous) => ({
                  ...previous,
                  description: event.target.value,
                }))
              }
            />
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium sm:col-span-2 lg:col-span-1">
            <input
              type="checkbox"
              checked={newProject.archived}
              onChange={(event) =>
                setNewProject((previous) => ({
                  ...previous,
                  archived: event.target.checked,
                }))
              }
              className="h-4 w-4 accent-primary"
            />
            Archiver immédiatement
          </label>
        </form>

        {projects.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Aucun projet pour l’instant. Ajoutez votre premier projet pour
            relier vos rapports.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {projects.map((project) => {
              const editing = editingProjectId === project.id;
              const busy = savingProjectId === project.id;
              return (
                <li
                  key={project.id}
                  className="rounded-2xl border bg-background/50 p-4"
                >
                  {editing ? (
                    <form
                      onSubmit={(event) => void saveProject(event, project.id)}
                      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_140px_120px_auto]"
                    >
                      <div className="space-y-1">
                        <Label htmlFor={`edit-name-${project.id}`}>Nom *</Label>
                        <Input
                          id={`edit-name-${project.id}`}
                          value={editProject.name}
                          onChange={(event) =>
                            setEditProject((previous) => ({
                              ...previous,
                              name: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`edit-code-${project.id}`}>Code</Label>
                        <Input
                          id={`edit-code-${project.id}`}
                          value={editProject.code}
                          maxLength={30}
                          onChange={(event) =>
                            setEditProject((previous) => ({
                              ...previous,
                              code: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`edit-color-${project.id}`}>
                          Couleur
                        </Label>
                        <input
                          id={`edit-color-${project.id}`}
                          type="color"
                          value={editProject.color}
                          onChange={(event) =>
                            setEditProject((previous) => ({
                              ...previous,
                              color: event.target.value,
                            }))
                          }
                          className="h-10 w-full cursor-pointer rounded-lg border bg-background p-1"
                        />
                      </div>
                      <div className="flex items-end gap-2">
                        <Button type="submit" size="sm" disabled={busy}>
                          <Check className="h-4 w-4" />
                          {busy ? "…" : "Enregistrer"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => setEditingProjectId(null)}
                        >
                          Annuler
                        </Button>
                      </div>
                      <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                        <Label htmlFor={`edit-desc-${project.id}`}>
                          Description
                        </Label>
                        <Textarea
                          id={`edit-desc-${project.id}`}
                          rows={2}
                          value={editProject.description}
                          onChange={(event) =>
                            setEditProject((previous) => ({
                              ...previous,
                              description: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium sm:col-span-2 lg:col-span-1">
                        <input
                          type="checkbox"
                          checked={editProject.archived}
                          onChange={(event) =>
                            setEditProject((previous) => ({
                              ...previous,
                              archived: event.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-primary"
                        />
                        Projet archivé
                      </label>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border"
                            style={{ backgroundColor: project.color }}
                            aria-hidden="true"
                          />
                          <span className="font-semibold">{project.name}</span>
                          {project.code && (
                            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                              {project.code}
                            </span>
                          )}
                          {project.archived && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                              Archivé
                            </span>
                          )}
                        </div>
                        {project.description && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {project.description}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => startEditProject(project)}
                        >
                          <PenLine className="h-4 w-4" /> Modifier
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void toggleArchived(project)}
                        >
                          {project.archived ? "Réactiver" : "Archiver"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={busy}
                          aria-label={`Supprimer le projet ${project.name}`}
                          onClick={() => requestDeleteProject(project)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ------------------------------ Chapitres ----------------------------- */}
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-xl font-bold">Chapitres du rapport</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Activez, renommez, réordonnez ou masquez les chapitres. Ajoutez
                vos propres champs (texte court, texte long ou liste) : ils
                apparaissent dans le formulaire, les PDF et les exports.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={requestResetChapters}
              disabled={savingChapters}
            >
              <RotateCcw className="h-4 w-4" /> Réinitialiser
            </Button>
            <Button
              type="button"
              onClick={() => void saveChapters()}
              disabled={savingChapters || !chaptersDirty}
            >
              <Save className="h-4 w-4" />
              {savingChapters
                ? "Enregistrement…"
                : chaptersDirty
                  ? "Enregistrer les chapitres *"
                  : "Chapitres enregistrés"}
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">
            {chapters.length} chapitre{chapters.length > 1 ? "s" : ""}
          </span>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">
            {enabledChapters} affiché{enabledChapters > 1 ? "s" : ""}
          </span>
          {chaptersDirty && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-400">
              Modifications non enregistrées
            </span>
          )}
        </div>

        <ol className="mt-5 space-y-3">
          {chapters.map((chapter, index) => {
            const isCustom = chapter.id.startsWith("custom_");
            const isBuiltinNeedsHelp = chapter.id === "needsHelp";
            return (
              <li
                key={chapter.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  chapter.enabled
                    ? "bg-background/60"
                    : "bg-muted/30 opacity-70"
                }`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => moveChapter(index, -1)}
                      disabled={index === 0}
                      aria-label={`Monter le chapitre ${chapter.label || index + 1}`}
                      className="grid h-6 w-6 place-items-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveChapter(index, 1)}
                      disabled={index === chapters.length - 1}
                      aria-label={`Descendre le chapitre ${chapter.label || index + 1}`}
                      className="grid h-6 w-6 place-items-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={chapter.enabled}
                      onChange={(event) =>
                        updateChapter(index, {
                          enabled: event.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    Affiché
                  </label>

                  <div className="min-w-[200px] flex-1">
                    <Label
                      htmlFor={`chapter-label-${chapter.id}`}
                      className="text-xs text-muted-foreground"
                    >
                      Titre du chapitre
                    </Label>
                    <Input
                      id={`chapter-label-${chapter.id}`}
                      value={chapter.label}
                      maxLength={80}
                      onChange={(event) =>
                        updateChapter(index, { label: event.target.value })
                      }
                      className="mt-1 h-9"
                    />
                  </div>

                  <div className="w-40 shrink-0">
                    <Label className="text-xs text-muted-foreground">
                      Type
                    </Label>
                    {isCustom ? (
                      <select
                        aria-label={`Type du chapitre ${chapter.label}`}
                        value={chapter.type}
                        onChange={(event) =>
                          updateChapter(index, {
                            type: event.target.value as Exclude<
                              ReportChapterType,
                              "boolean"
                            >,
                          })
                        }
                        className="mt-1 h-9 w-full rounded-xl border bg-background px-3 text-sm"
                      >
                        {REPORT_CHAPTER_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="mt-1 flex h-9 items-center rounded-xl border bg-muted/40 px-3 text-xs font-semibold text-muted-foreground">
                        {isBuiltinNeedsHelp
                          ? "Oui / Non"
                          : chapterTypeLabel(chapter.type)}
                      </div>
                    )}
                  </div>

                  {isCustom ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Supprimer le chapitre ${chapter.label}`}
                      onClick={() => requestRemoveChapter(chapter)}
                      className="mt-4 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : (
                    <span
                      className="mt-4 shrink-0 rounded-full bg-muted px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
                      title={
                        BUILTIN_REPORT_CHAPTER_ID_SET.has(chapter.id)
                          ? "Chapitre intégré"
                          : undefined
                      }
                    >
                      Intégré
                    </span>
                  )}
                </div>
                {isCustom && (
                  <p className="mt-2 pl-10 font-mono text-[10px] text-muted-foreground">
                    {chapter.id}
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        <form
          onSubmit={addChapter}
          className="mt-5 grid gap-3 rounded-2xl border border-dashed bg-background/40 p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="new-chapter-label">Nouveau chapitre</Label>
            <Input
              id="new-chapter-label"
              value={newChapterLabel}
              maxLength={80}
              placeholder="Ex. : Suivi des tests automatisés"
              onChange={(event) => setNewChapterLabel(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-chapter-type">Type de champ</Label>
            <select
              id="new-chapter-type"
              value={newChapterType}
              onChange={(event) =>
                setNewChapterType(
                  event.target.value as Exclude<ReportChapterType, "boolean">,
                )
              }
              className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
            >
              {REPORT_CHAPTER_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={chapters.length >= 40}>
            <Plus className="h-4 w-4" /> Ajouter le chapitre
          </Button>
        </form>
      </section>

      {/* ------------------------------ Signature ----------------------------- */}
      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <PenLine className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-bold">Signatures électroniques</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Ajoutez les images de signature du stagiaire et du maître de stage
              (PNG ou JPEG, 2 Mo maximum) ainsi que leurs informations. Vous
              pourrez les inclure séparément dans chaque rapport depuis le
              formulaire.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          <SignatureSettings
            kind="intern"
            profile={profile}
            onProfileChange={setProfile}
          />
          <SignatureSettings
            kind="supervisor"
            profile={profile}
            onProfileChange={setProfile}
          />
        </div>
      </section>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ""}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel ?? "Confirmer"}
        destructive={confirm?.destructive ?? true}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!confirm) return;
          const succeeded = await confirm.action();
          if (succeeded) setConfirm(null);
        }}
      />
    </div>
  );
}

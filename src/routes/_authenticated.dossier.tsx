import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Archive,
  Clock,
  Download,
  Eye,
  FileDown,
  FileText,
  Flag,
  GraduationCap,
  ListChecks,
  Palette,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  apiBackupUrl,
  apiCreateStageDocument,
  apiCreateStageMilestone,
  apiDeleteStageDay,
  apiDeleteStageDocument,
  apiDeleteStageDocumentFile,
  apiDeleteStageMilestone,
  apiExportUrl,
  apiGetProfile,
  apiGetReports,
  apiGetStageDocuments,
  apiGetStageMilestones,
  apiGetTimesheet,
  apiSaveStageDay,
  apiStageDocumentFileUrl,
  apiSynthesisPdfUrl,
  apiTimesheetPdfUrl,
  apiUpdateStageDocument,
  apiUpdateStageMilestone,
  apiUploadStageDocumentFile,
  type DailyReport,
  type Profile,
  type StageDayKind,
  type StageDocument,
  type StageDocumentCategory,
  type StageDocumentStatus,
  type StageMilestone,
  type StageMilestoneStatus,
  type Timesheet,
  type TimesheetRow,
} from "@/lib/api";
import { fmtShort, iso } from "@/lib/dates";
import { formatSize } from "@/lib/format";
import {
  countOverdue,
  currentMonth,
  DEFAULT_CHECKLIST,
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABEL,
  DOCUMENT_STATUSES,
  DOCUMENT_STATUS_LABEL,
  documentsSummary,
  formatHours,
  hoursProgress,
  MILESTONE_STATUSES,
  MILESTONE_STATUS_LABEL,
  milestonesSummary,
  monthLabel,
  STAGE_DAY_KINDS,
  totalHoursFromReports,
} from "@/lib/stage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader } from "@/components/Loader";
import { ConfirmDialog } from "@/components/Modal";

export const Route = createFileRoute("/_authenticated/dossier")({
  head: () => ({
    meta: [
      { title: "Dossier de stage — rapMake" },
      {
        name: "description",
        content:
          "Documents administratifs, jalons, relevé mensuel d'heures et exports de votre stage.",
      },
      { property: "og:title", content: "Dossier de stage — rapMake" },
      {
        property: "og:description",
        content:
          "Documents administratifs, jalons, relevé mensuel d'heures et exports de votre stage.",
      },
    ],
  }),
  component: DossierPage,
});

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

const DOCUMENT_BADGE: Record<StageDocumentStatus, string> = {
  a_faire: "bg-muted text-muted-foreground",
  en_cours: "bg-accent/15 text-accent",
  valide: "bg-success/15 text-success",
};

const MILESTONE_BADGE: Record<StageMilestoneStatus, string> = {
  a_faire: "bg-muted text-muted-foreground",
  en_cours: "bg-accent/15 text-accent",
  termine: "bg-success/15 text-success",
};

function message(error: unknown, fallback = "Une erreur est survenue") {
  return error instanceof Error ? error.message : fallback;
}

function DossierPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [documents, setDocuments] = useState<StageDocument[]>([]);
  const [milestones, setMilestones] = useState<StageMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [documentToDelete, setDocumentToDelete] =
    useState<StageDocument | null>(null);
  const [documentFileToRemove, setDocumentFileToRemove] =
    useState<StageDocument | null>(null);
  const [milestoneToDelete, setMilestoneToDelete] =
    useState<StageMilestone | null>(null);

  const [month, setMonth] = useState(currentMonth());
  const [timesheet, setTimesheet] = useState<Timesheet | null>(null);
  const [timesheetLoading, setTimesheetLoading] = useState(true);
  const [savingDay, setSavingDay] = useState<string | null>(null);

  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [addingChecklist, setAddingChecklist] = useState(false);

  const [docName, setDocName] = useState("");
  const [docCategory, setDocCategory] =
    useState<StageDocumentCategory>("convention");
  const [docDueDate, setDocDueDate] = useState("");
  const [docNotes, setDocNotes] = useState("");

  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDueDate, setMilestoneDueDate] = useState("");
  const [milestoneDescription, setMilestoneDescription] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiGetProfile(),
      apiGetReports(),
      apiGetStageDocuments(),
      apiGetStageMilestones(),
    ])
      .then(([loadedProfile, loadedReports, loadedDocs, loadedMilestones]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setReports(loadedReports);
        setDocuments(loadedDocs);
        setMilestones(loadedMilestones);
      })
      .catch((error) => {
        if (active) toast.error(message(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setTimesheetLoading(true);
    apiGetTimesheet(month)
      .then((loaded) => {
        if (active) setTimesheet(loaded);
      })
      .catch((error) => {
        if (active) toast.error(message(error));
      })
      .finally(() => {
        if (active) setTimesheetLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  const today = iso(new Date());
  const totalHours = useMemo(() => totalHoursFromReports(reports), [reports]);
  const hours = useMemo(
    () => hoursProgress(totalHours, profile?.targetHours),
    [totalHours, profile?.targetHours],
  );
  const docStats = useMemo(() => documentsSummary(documents), [documents]);
  const milestoneStats = useMemo(
    () => milestonesSummary(milestones),
    [milestones],
  );
  const overdue = useMemo(
    () => countOverdue(documents, milestones, today),
    [documents, milestones, today],
  );

  async function reloadDocuments() {
    setDocuments(await apiGetStageDocuments());
  }

  async function reloadMilestones() {
    setMilestones(await apiGetStageMilestones());
  }

  async function refreshTimesheet() {
    setTimesheet(await apiGetTimesheet(month));
  }

  /* ------------------------------ Documents ----------------------------- */

  async function addDocument(event: React.FormEvent) {
    event.preventDefault();
    if (!docName.trim()) {
      toast.error("Le nom du document est obligatoire");
      return;
    }
    try {
      await apiCreateStageDocument({
        name: docName.trim(),
        category: docCategory,
        dueDate: docDueDate || null,
        notes: docNotes.trim() || null,
      });
      setDocName("");
      setDocDueDate("");
      setDocNotes("");
      await reloadDocuments();
      toast.success("Document ajouté");
    } catch (error) {
      toast.error(message(error));
    }
  }

  async function addDefaultChecklist() {
    const missing = DEFAULT_CHECKLIST.filter(
      (item) =>
        !documents.some(
          (doc) => doc.category === item.category && doc.name === item.name,
        ),
    );
    if (!missing.length) {
      toast.info("La check-list type est déjà complète");
      return;
    }
    setAddingChecklist(true);
    try {
      for (const item of missing) {
        await apiCreateStageDocument({
          name: item.name,
          category: item.category,
        });
      }
      await reloadDocuments();
      toast.success(
        `${missing.length} document${missing.length > 1 ? "s" : ""} ajouté${missing.length > 1 ? "s" : ""}`,
      );
    } catch (error) {
      toast.error(message(error));
    } finally {
      setAddingChecklist(false);
    }
  }

  async function updateDocument(
    id: string,
    patch: Partial<{
      name: string;
      category: StageDocumentCategory;
      status: StageDocumentStatus;
      dueDate: string | null;
      notes: string | null;
    }>,
  ) {
    try {
      const updated = await apiUpdateStageDocument(id, patch);
      setDocuments((previous) =>
        previous.map((doc) => (doc.id === id ? updated : doc)),
      );
    } catch (error) {
      toast.error(message(error));
    }
  }

  async function deleteDocument() {
    if (!documentToDelete) return;
    try {
      await apiDeleteStageDocument(documentToDelete.id);
      setDocuments((previous) =>
        previous.filter((doc) => doc.id !== documentToDelete.id),
      );
      setDocumentToDelete(null);
      toast.success("Document supprimé");
    } catch (error) {
      toast.error(message(error));
    }
  }

  async function uploadDocumentFile(id: string, file: File | undefined) {
    if (!file) return;
    setUploadingDocId(id);
    try {
      const updated = await apiUploadStageDocumentFile(id, file);
      setDocuments((previous) =>
        previous.map((doc) => (doc.id === id ? updated : doc)),
      );
      toast.success("Fichier joint au document");
    } catch (error) {
      toast.error(message(error));
    } finally {
      setUploadingDocId(null);
    }
  }

  async function removeDocumentFile() {
    if (!documentFileToRemove) return;
    try {
      const updated = await apiDeleteStageDocumentFile(documentFileToRemove.id);
      setDocuments((previous) =>
        previous.map((doc) =>
          doc.id === documentFileToRemove.id ? updated : doc,
        ),
      );
      setDocumentFileToRemove(null);
      toast.success("Fichier supprimé");
    } catch (error) {
      toast.error(message(error));
    }
  }

  /* ------------------------------- Jalons ------------------------------- */

  async function addMilestone(event: React.FormEvent) {
    event.preventDefault();
    if (!milestoneTitle.trim()) {
      toast.error("Le titre du jalon est obligatoire");
      return;
    }
    try {
      await apiCreateStageMilestone({
        title: milestoneTitle.trim(),
        dueDate: milestoneDueDate || null,
        description: milestoneDescription.trim() || null,
      });
      setMilestoneTitle("");
      setMilestoneDueDate("");
      setMilestoneDescription("");
      await reloadMilestones();
      toast.success("Jalon ajouté");
    } catch (error) {
      toast.error(message(error));
    }
  }

  async function updateMilestone(
    id: string,
    patch: Partial<{
      title: string;
      description: string | null;
      dueDate: string | null;
      status: StageMilestoneStatus;
      progress: number;
    }>,
  ) {
    try {
      const updated = await apiUpdateStageMilestone(id, patch);
      setMilestones((previous) =>
        previous.map((item) => (item.id === id ? updated : item)),
      );
    } catch (error) {
      toast.error(message(error));
    }
  }

  async function changeMilestoneStatus(
    id: string,
    status: StageMilestoneStatus,
  ) {
    const patch: { status: StageMilestoneStatus; progress?: number } = {
      status,
    };
    if (status === "termine") patch.progress = 100;
    try {
      const updated = await apiUpdateStageMilestone(id, patch);
      setMilestones((previous) =>
        previous.map((item) => (item.id === id ? updated : item)),
      );
    } catch (error) {
      toast.error(message(error));
    }
  }

  function changeMilestoneProgress(id: string, value: number) {
    setMilestones((previous) =>
      previous.map((item) =>
        item.id === id
          ? {
              ...item,
              progress: Math.min(100, Math.max(0, value)),
            }
          : item,
      ),
    );
  }

  async function saveMilestoneProgress(id: string, value: number) {
    await updateMilestone(id, { progress: Math.min(100, Math.max(0, value)) });
  }

  async function deleteMilestone() {
    if (!milestoneToDelete) return;
    try {
      await apiDeleteStageMilestone(milestoneToDelete.id);
      setMilestones((previous) =>
        previous.filter((item) => item.id !== milestoneToDelete.id),
      );
      setMilestoneToDelete(null);
      toast.success("Jalon supprimé");
    } catch (error) {
      toast.error(message(error));
    }
  }

  /* ------------------------------ Relevé -------------------------------- */

  async function changeDay(row: TimesheetRow, value: string) {
    setSavingDay(row.date);
    try {
      if (value === "") {
        if (row.kind !== null) {
          await apiDeleteStageDay(row.date).catch(() => {});
        }
      } else {
        await apiSaveStageDay({
          dayDate: row.date,
          kind: value as StageDayKind,
          note: row.note,
        });
      }
      await refreshTimesheet();
      toast.success("Journée mise à jour");
    } catch (error) {
      toast.error(message(error));
    } finally {
      setSavingDay(null);
    }
  }

  if (loading) return <Loader />;

  const hasStageInfo = Boolean(
    profile?.school ||
    profile?.diploma ||
    profile?.company ||
    profile?.supervisor ||
    profile?.pedagogicalTutor ||
    profile?.remotePolicy,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Dossier de stage</h1>
          <p className="mt-1 text-muted-foreground">
            Documents administratifs, jalons, relevé mensuel d'heures et exports
            de votre stage.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/settings">
            <GraduationCap className="h-4 w-4" /> Compléter mon profil
          </Link>
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <OverviewCard
          icon={<Clock className="h-5 w-5" />}
          label="Heures réalisées"
          value={formatHours(totalHours)}
          detail={
            profile?.targetHours
              ? `Objectif : ${formatHours(profile.targetHours)} · ${hours.percent} %${hours.remaining !== null ? ` · reste ${formatHours(hours.remaining)}` : ""}`
              : "Renseignez un objectif d'heures dans les paramètres"
          }
          progress={profile?.targetHours ? hours.percent : undefined}
        />
        <OverviewCard
          icon={<ListChecks className="h-5 w-5" />}
          label="Documents validés"
          value={`${docStats.valide} / ${docStats.total}`}
          detail={
            docStats.total
              ? `${docStats.enCours} en cours · ${docStats.aFaire} à faire`
              : "Ajoutez vos documents administratifs"
          }
          progress={docStats.total ? docStats.percent : undefined}
        />
        <OverviewCard
          icon={<Flag className="h-5 w-5" />}
          label="Jalons"
          value={`${milestoneStats.termines} / ${milestoneStats.total}`}
          detail={
            milestoneStats.total
              ? `Progression moyenne : ${milestoneStats.averageProgress} %`
              : "Suivez les étapes clés de votre stage"
          }
          progress={
            milestoneStats.total ? milestoneStats.averageProgress : undefined
          }
        />
      </section>

      {overdue > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
          <span>
            <strong>{overdue}</strong> échéance{overdue > 1 ? "s" : ""} dépassée
            {overdue > 1 ? "s" : ""} dans votre dossier de stage.
          </span>
        </div>
      )}

      {hasStageInfo && (
        <section className="rounded-3xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-bold">Cadre du stage</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {profile?.school && (
              <InfoItem label="Établissement" value={profile.school} />
            )}
            {profile?.diploma && (
              <InfoItem label="Formation / diplôme" value={profile.diploma} />
            )}
            {profile?.pedagogicalTutor && (
              <InfoItem
                label="Tuteur pédagogique"
                value={profile.pedagogicalTutor}
              />
            )}
            {profile?.company && (
              <InfoItem label="Entreprise" value={profile.company} />
            )}
            {profile?.supervisor && (
              <InfoItem label="Maître de stage" value={profile.supervisor} />
            )}
            {profile?.startDate && profile?.endDate && (
              <InfoItem
                label="Période"
                value={`du ${fmtShort(profile.startDate)} au ${fmtShort(profile.endDate)}`}
              />
            )}
            {profile?.weeklyHours && (
              <InfoItem
                label="Durée hebdomadaire"
                value={`${profile.weeklyHours} h par semaine`}
              />
            )}
            {profile?.targetHours && (
              <InfoItem
                label="Objectif d'heures"
                value={formatHours(profile.targetHours)}
              />
            )}
          </dl>
          {profile?.remotePolicy && (
            <div className="mt-4 rounded-2xl bg-muted/50 p-4 text-sm">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Politique de télétravail
              </div>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">
                {profile.remotePolicy}
              </p>
            </div>
          )}
        </section>
      )}

      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">Documents administratifs</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Convention, attestation, livret d'évaluation, rapport… Suivez leur
              statut, leur échéance et joignez les fichiers.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void addDefaultChecklist()}
            disabled={addingChecklist}
          >
            <ListChecks className="h-4 w-4" />
            {addingChecklist ? "Ajout…" : "Ajouter la check-list type"}
          </Button>
        </div>

        <form
          onSubmit={addDocument}
          className="mt-5 grid gap-4 rounded-2xl border bg-background/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1.5 lg:col-span-2">
            <Label htmlFor="doc-name">Nom du document</Label>
            <Input
              id="doc-name"
              placeholder="Ex. : Convention de stage signée"
              value={docName}
              onChange={(event) => setDocName(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-category">Catégorie</Label>
            <select
              id="doc-category"
              className={SELECT_CLASS}
              value={docCategory}
              onChange={(event) =>
                setDocCategory(event.target.value as StageDocumentCategory)
              }
            >
              {DOCUMENT_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc-due">Échéance</Label>
            <Input
              id="doc-due"
              type="date"
              value={docDueDate}
              onChange={(event) => setDocDueDate(event.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="doc-notes">Notes (facultatif)</Label>
            <Input
              id="doc-notes"
              placeholder="Remarques, interlocuteur, référence…"
              value={docNotes}
              onChange={(event) => setDocNotes(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" /> Ajouter le document
            </Button>
          </div>
        </form>

        {documents.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            Aucun document pour l'instant. Ajoutez la check-list type pour
            démarrer rapidement.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {documents.map((doc) => {
              const isOverdue =
                doc.status !== "valide" &&
                Boolean(doc.dueDate) &&
                (doc.dueDate ?? "") < today;
              const uploading = uploadingDocId === doc.id;
              return (
                <li
                  key={doc.id}
                  className="rounded-2xl border bg-background/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{doc.name}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${DOCUMENT_BADGE[doc.status]}`}
                        >
                          {DOCUMENT_STATUS_LABEL[doc.status]}
                        </span>
                        {isOverdue && (
                          <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                            Échéance dépassée
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {DOCUMENT_CATEGORY_LABEL[doc.category]}
                        {doc.notes ? ` · ${doc.notes}` : ""}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Supprimer ${doc.name}`}
                      onClick={() => setDocumentToDelete(doc)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <Label htmlFor={`status-${doc.id}`} className="text-xs">
                        Statut
                      </Label>
                      <select
                        id={`status-${doc.id}`}
                        className={`${SELECT_CLASS} w-36`}
                        value={doc.status}
                        onChange={(event) =>
                          void updateDocument(doc.id, {
                            status: event.target.value as StageDocumentStatus,
                          })
                        }
                      >
                        {DOCUMENT_STATUSES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`due-${doc.id}`} className="text-xs">
                        Échéance
                      </Label>
                      <Input
                        id={`due-${doc.id}`}
                        type="date"
                        className="h-9 w-40"
                        value={doc.dueDate ?? ""}
                        onChange={(event) =>
                          void updateDocument(doc.id, {
                            dueDate: event.target.value || null,
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" size="sm" asChild>
                        <label className="cursor-pointer">
                          <Upload className="h-4 w-4" />
                          {uploading
                            ? "Envoi…"
                            : doc.filePath
                              ? "Remplacer le fichier"
                              : "Joindre un fichier"}
                          <input
                            type="file"
                            className="sr-only"
                            disabled={uploading}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = "";
                              void uploadDocumentFile(doc.id, file);
                            }}
                          />
                        </label>
                      </Button>
                      {doc.filePath && (
                        <>
                          <Button variant="ghost" size="sm" asChild>
                            <a href={apiStageDocumentFileUrl(doc.id)} download>
                              <Download className="h-4 w-4" /> Télécharger
                            </a>
                          </Button>
                          <Button variant="ghost" size="sm" asChild>
                            <a
                              href={apiStageDocumentFileUrl(doc.id, true)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Eye className="h-4 w-4" /> Aperçu
                            </a>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDocumentFileToRemove(doc)}
                          >
                            <Trash2 className="h-4 w-4" /> Fichier
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  {doc.filePath && (
                    <div className="mt-2 text-xs text-muted-foreground">
                      {doc.fileName ?? "Fichier joint"} ·{" "}
                      {formatSize(doc.fileSize)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-bold">Jalons et livrables</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Planifiez les étapes clés de votre stage et suivez leur progression.
          </p>
        </div>

        <form
          onSubmit={addMilestone}
          className="mt-5 grid gap-4 rounded-2xl border bg-background/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1.5 lg:col-span-2">
            <Label htmlFor="milestone-title">Titre du jalon</Label>
            <Input
              id="milestone-title"
              placeholder="Ex. : Livraison du module de facturation"
              value={milestoneTitle}
              onChange={(event) => setMilestoneTitle(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="milestone-due">Échéance</Label>
            <Input
              id="milestone-due"
              type="date"
              value={milestoneDueDate}
              onChange={(event) => setMilestoneDueDate(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" /> Ajouter le jalon
            </Button>
          </div>
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
            <Label htmlFor="milestone-description">
              Description (facultatif)
            </Label>
            <Input
              id="milestone-description"
              placeholder="Livrable attendu, critères de validation…"
              value={milestoneDescription}
              onChange={(event) => setMilestoneDescription(event.target.value)}
            />
          </div>
        </form>

        {milestones.length === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            Aucun jalon pour l'instant.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {milestones.map((milestone) => {
              const isOverdue =
                milestone.status !== "termine" &&
                Boolean(milestone.dueDate) &&
                (milestone.dueDate ?? "") < today;
              return (
                <li
                  key={milestone.id}
                  className="rounded-2xl border bg-background/50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{milestone.title}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${MILESTONE_BADGE[milestone.status]}`}
                        >
                          {MILESTONE_STATUS_LABEL[milestone.status]}
                        </span>
                        {isOverdue && (
                          <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                            Échéance dépassée
                          </span>
                        )}
                      </div>
                      {milestone.description && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {milestone.description}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Supprimer ${milestone.title}`}
                      onClick={() => setMilestoneToDelete(milestone)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-3 grid gap-4 sm:grid-cols-[150px_160px_1fr] sm:items-end">
                    <div className="space-y-1">
                      <Label
                        htmlFor={`milestone-status-${milestone.id}`}
                        className="text-xs"
                      >
                        Statut
                      </Label>
                      <select
                        id={`milestone-status-${milestone.id}`}
                        className={SELECT_CLASS}
                        value={milestone.status}
                        onChange={(event) =>
                          void changeMilestoneStatus(
                            milestone.id,
                            event.target.value as StageMilestoneStatus,
                          )
                        }
                      >
                        {MILESTONE_STATUSES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`milestone-due-${milestone.id}`}
                        className="text-xs"
                      >
                        Échéance
                      </Label>
                      <Input
                        id={`milestone-due-${milestone.id}`}
                        type="date"
                        className="h-9"
                        value={milestone.dueDate ?? ""}
                        onChange={(event) =>
                          void updateMilestone(milestone.id, {
                            dueDate: event.target.value || null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label
                        htmlFor={`milestone-progress-${milestone.id}`}
                        className="text-xs"
                      >
                        Progression : {milestone.progress} %
                      </Label>
                      <input
                        id={`milestone-progress-${milestone.id}`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={milestone.progress}
                        onChange={(event) =>
                          changeMilestoneProgress(
                            milestone.id,
                            Number(event.target.value),
                          )
                        }
                        onPointerUp={(event) =>
                          void saveMilestoneProgress(
                            milestone.id,
                            Number(event.currentTarget.value),
                          )
                        }
                        onKeyUp={(event) =>
                          void saveMilestoneProgress(
                            milestone.id,
                            Number(event.currentTarget.value),
                          )
                        }
                        onBlur={(event) =>
                          void saveMilestoneProgress(
                            milestone.id,
                            Number(event.currentTarget.value),
                          )
                        }
                        className="mt-2 w-full accent-primary"
                      />
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${milestone.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">Relevé mensuel d'heures</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Présence, télétravail, absences et congés — généré depuis vos
              rapports journaliers.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label htmlFor="timesheet-month" className="text-xs">
                Mois
              </Label>
              <Input
                id="timesheet-month"
                type="month"
                className="w-44"
                value={month}
                onChange={(event) =>
                  setMonth(event.target.value || currentMonth())
                }
              />
            </div>
            <Button asChild>
              <a
                href={apiTimesheetPdfUrl(month)}
                target="_blank"
                rel="noreferrer"
              >
                <FileDown className="h-4 w-4" /> Relevé PDF
              </a>
            </Button>
          </div>
        </div>

        {timesheetLoading && !timesheet ? (
          <Loader />
        ) : timesheet ? (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MiniStat
                label="Jours travaillés"
                value={String(timesheet.totals.workedDays)}
              />
              <MiniStat
                label="Télétravail"
                value={String(timesheet.totals.remoteDays)}
              />
              <MiniStat
                label="Absences / congés"
                value={String(timesheet.totals.absentDays)}
              />
              <MiniStat
                label="Heures réalisées"
                value={formatHours(timesheet.totals.hours)}
              />
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Mois de {monthLabel(month)} · {timesheet.totals.reportCount}{" "}
              rapport
              {timesheet.totals.reportCount > 1 ? "s" : ""} renseigné
              {timesheet.totals.reportCount > 1 ? "s" : ""}.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b text-left text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Jour</th>
                    <th className="py-2 pr-3">Statut</th>
                    <th className="py-2 pr-3">Horaires</th>
                    <th className="py-2 pr-3">Heures</th>
                    <th className="py-2 pr-3">Type de journée</th>
                  </tr>
                </thead>
                <tbody>
                  {timesheet.rows.map((row) => (
                    <tr
                      key={row.date}
                      className={`border-b last:border-0 ${row.isAbsent ? "text-muted-foreground" : ""}`}
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {fmtShort(row.date)}
                      </td>
                      <td className="py-2 pr-3 capitalize">{row.weekday}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            row.status === "teletravail"
                              ? "bg-accent/15 text-accent"
                              : row.isAbsent
                                ? "bg-muted text-muted-foreground"
                                : row.status === "a_completer"
                                  ? "bg-destructive/10 text-destructive"
                                  : row.isWorked
                                    ? "bg-success/15 text-success"
                                    : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {row.label}
                        </span>
                        {row.note && (
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {row.note}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {row.startTime && row.endTime
                          ? `${row.startTime} – ${row.endTime}`
                          : "—"}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap font-medium">
                        {row.hours > 0 ? formatHours(row.hours) : "—"}
                      </td>
                      <td className="py-2 pr-3">
                        <select
                          aria-label={`Type de journée pour le ${fmtShort(row.date)}`}
                          className={`${SELECT_CLASS} h-8 w-48 text-xs`}
                          value={row.kind ?? ""}
                          disabled={savingDay === row.date}
                          onChange={(event) =>
                            void changeDay(row, event.target.value)
                          }
                        >
                          <option value="">Automatique</option>
                          {STAGE_DAY_KINDS.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="mt-5 text-sm text-muted-foreground">
            Impossible de charger le relevé pour ce mois.
          </p>
        )}
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Archive className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-bold">Synthèse et exports</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Générez le bilan complet de votre stage ou exportez toutes vos
              données.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <ExportLink
            href={apiSynthesisPdfUrl()}
            title="Bilan de stage (PDF)"
            description="Synthèse des rapports, heures, documents et jalons avec page de garde et visas."
            icon={<FileText className="h-5 w-5" />}
          />
          <ExportLink
            href={apiExportUrl("zip")}
            title="Archive ZIP complète"
            description="Sauvegarde JSON, rapports journaliers PDF, relevés, bilan, pièces jointes, Markdown et CSV."
            icon={<Archive className="h-5 w-5" />}
          />
          <ExportLink
            href={apiExportUrl("markdown")}
            title="Journal de stage (Markdown)"
            description="Tous vos rapports journaliers dans un fichier texte structuré."
            icon={<FileText className="h-5 w-5" />}
          />
          <ExportLink
            href={apiExportUrl("csv")}
            title="Rapports journaliers (CSV)"
            description="Tableur compatible Excel (séparateur point-virgule, encodage UTF-8)."
            icon={<FileText className="h-5 w-5" />}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <a
              href={apiSynthesisPdfUrl(undefined, undefined, true)}
              target="_blank"
              rel="noreferrer"
            >
              <Eye className="h-4 w-4" /> Aperçu du bilan
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to="/appearance">
              <Palette className="h-4 w-4" /> Personnaliser l'apparence des PDF
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={apiBackupUrl()} download>
              <Download className="h-4 w-4" /> Sauvegarde JSON
            </a>
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={!!documentToDelete}
        title={
          documentToDelete
            ? `Supprimer le document « ${documentToDelete.name} » ?`
            : "Supprimer ce document ?"
        }
        description={
          documentToDelete?.filePath
            ? "Le document et son fichier joint seront définitivement supprimés."
            : "Ce document sera définitivement supprimé de votre dossier de stage."
        }
        confirmLabel="Supprimer le document"
        onClose={() => setDocumentToDelete(null)}
        onConfirm={deleteDocument}
      />
      <ConfirmDialog
        open={!!documentFileToRemove}
        title="Supprimer le fichier joint ?"
        description={
          documentFileToRemove
            ? `Le fichier « ${documentFileToRemove.fileName ?? "joint"} » sera retiré du document « ${documentFileToRemove.name} ». Le document reste conservé.`
            : undefined
        }
        confirmLabel="Supprimer le fichier"
        onClose={() => setDocumentFileToRemove(null)}
        onConfirm={removeDocumentFile}
      />
      <ConfirmDialog
        open={!!milestoneToDelete}
        title={
          milestoneToDelete
            ? `Supprimer le jalon « ${milestoneToDelete.title} » ?`
            : "Supprimer ce jalon ?"
        }
        description="Le jalon et sa progression seront définitivement supprimés du dossier de stage."
        confirmLabel="Supprimer le jalon"
        onClose={() => setMilestoneToDelete(null)}
        onConfirm={deleteMilestone}
      />
    </div>
  );
}

function OverviewCard({
  icon,
  label,
  value,
  detail,
  progress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  progress?: number | undefined;
}) {
  return (
    <div className="rounded-3xl border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </div>
          <div className="mt-2 font-display text-3xl font-bold tracking-tight">
            {value}
          </div>
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
      </div>
      {progress !== undefined && (
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-background/50 p-3">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-display text-xl font-bold">{value}</div>
    </div>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

function ExportLink({
  href,
  title,
  description,
  icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="flex items-start gap-3 rounded-2xl border bg-background/50 p-4 transition-colors hover:bg-muted/50"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-semibold">
          {title}
          <Download className="h-3.5 w-3.5 text-muted-foreground" />
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {description}
        </span>
      </span>
    </a>
  );
}

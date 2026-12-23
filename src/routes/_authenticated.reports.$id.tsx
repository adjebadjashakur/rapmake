import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Download,
  ExternalLink,
  Eye,
  FileImage,
  FileText,
  Paperclip,
  PenLine,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ReportForm } from "@/components/ReportForm";
import {
  apiDailyPdfUrl,
  apiDeleteAttachment,
  apiDeleteReport,
  apiDownloadAttachmentUrl,
  apiGetAttachments,
  apiGetProfile,
  apiGetProjects,
  apiGetReport,
  apiPreviewAttachmentUrl,
  apiUpdateReport,
  apiUploadAttachment,
  type Attachment,
  type DailyReport,
  type Profile,
  type Project,
  type ReportInput,
} from "@/lib/api";
import { fmtLong, fmtShort } from "@/lib/dates";
import { formatSize } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/Loader";
import { ConfirmDialog } from "@/components/Modal";

export const Route = createFileRoute("/_authenticated/reports/$id")({
  head: () => ({
    meta: [
      { title: "Rapport journalier — rapMake" },
      {
        name: "description",
        content: "Consulter et modifier un rapport journalier de stage.",
      },
      { property: "og:title", content: "Rapport journalier — rapMake" },
      {
        property: "og:description",
        content: "Consulter et modifier un rapport journalier de stage.",
      },
    ],
  }),
  component: ReportPage,
});

function ReportPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState<DailyReport | null>(null);
  const [files, setFiles] = useState<Attachment[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState<Attachment | null>(null);
  const [confirmDeleteReport, setConfirmDeleteReport] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<Attachment | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const latestInput = useRef<ReportInput | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiGetReport(id),
      apiGetAttachments(id),
      apiGetProfile(),
      apiGetProjects(),
    ])
      .then(([loadedReport, loadedFiles, loadedProfile, loadedProjects]) => {
        if (!active) return;
        setReport(loadedReport);
        setFiles(loadedFiles);
        setProfile(loadedProfile);
        setProjects(loadedProjects);
      })
      .catch((error) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : "Erreur");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const autoSave = useCallback(
    async (input: ReportInput) => {
      latestInput.current = input;
      const saved = await apiUpdateReport(id, input);
      setReport(saved);
    },
    [id],
  );

  if (loading) return <Loader />;
  if (!report) return <p>Rapport introuvable.</p>;

  async function save(input: ReportInput) {
    setSaving(true);
    try {
      const saved = await apiUpdateReport(id, input);
      setReport(saved);
      latestInput.current = saved;
      toast.success("Rapport mis à jour");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    try {
      await apiDeleteReport(id);
      toast.success("Rapport supprimé");
      setConfirmDeleteReport(false);
      navigate({ to: "/reports" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
    }
  }

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    for (const file of Array.from(list)) {
      try {
        const attachment = await apiUploadAttachment(id, file);
        setFiles((previous) => [...previous, attachment]);
      } catch (error) {
        toast.error(
          `Échec de l'envoi de "${file.name}" : ${error instanceof Error ? error.message : ""}`,
        );
      }
    }
    setUploading(false);
  }

  async function removeFile(fileId: string): Promise<boolean> {
    try {
      await apiDeleteAttachment(fileId);
      setFiles((previous) => previous.filter((f) => f.id !== fileId));
      setPreviewFile((current) => (current?.id === fileId ? null : current));
      setFileToDelete((current) => (current?.id === fileId ? null : current));
      toast.success("Fichier supprimé");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur");
      return false;
    }
  }

  const project = report.projectId
    ? projects.find((item) => item.id === report.projectId)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted-foreground">Rapport journalier</p>
            {project && (
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: project.color }}
                  aria-hidden="true"
                />
                {project.name}
                {project.code ? ` · ${project.code}` : ""}
              </span>
            )}
            {(report.includeSignature || report.includeSupervisorSignature) && (
              <span className="inline-flex items-center gap-1 rounded-full border bg-primary/5 px-2.5 py-0.5 text-xs font-semibold text-primary">
                <PenLine className="h-3 w-3" />
                {report.includeSignature && report.includeSupervisorSignature
                  ? "Signatures électroniques"
                  : report.includeSupervisorSignature
                    ? "Signature du maître de stage"
                    : "Signature électronique"}
              </span>
            )}
          </div>
          <h1 className="text-3xl font-bold capitalize">
            {fmtLong(report.reportDate)}
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a
              href={apiDailyPdfUrl(report.id, true)}
              target="_blank"
              rel="noreferrer"
            >
              <Eye className="h-4 w-4" /> Aperçu PDF
            </a>
          </Button>
          <Button variant="ghost" size="icon" asChild>
            <a
              href={apiDailyPdfUrl(report.id)}
              aria-label="Télécharger le PDF"
              title="Télécharger le PDF"
            >
              <Download className="h-4 w-4" />
            </a>
          </Button>
          <Button
            variant="outline"
            onClick={() => setConfirmDeleteReport(true)}
            className="text-destructive"
            aria-label="Supprimer le rapport"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ReportForm
        key={report.id}
        initial={report}
        onSubmit={save}
        onAutoSave={autoSave}
        onChangeReport={(next) =>
          setReport((previous) =>
            previous ? { ...previous, ...next } : previous,
          )
        }
        saving={saving}
        projects={projects}
        profile={profile}
        reportConfig={profile?.reportConfig}
      />

      <section
        onDragOver={(event) => {
          event.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setIsDraggingFiles(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDraggingFiles(false);
          void upload(event.dataTransfer.files);
        }}
        className={`overflow-hidden rounded-3xl border bg-card shadow-sm transition-all ${isDraggingFiles ? "border-primary ring-4 ring-primary/10" : ""}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold">
              <Paperclip className="h-4 w-4 text-primary" /> Pièces jointes
              {files.length > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground">
                  {files.length}
                </span>
              )}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Prévisualisez les images et PDF. Les images sont intégrées au PDF
              du rapport.
            </p>
          </div>
          <label
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors hover:bg-muted ${uploading ? "pointer-events-none opacity-60" : ""}`}
          >
            <Upload className="h-4 w-4" />{" "}
            {uploading ? "Envoi en cours…" : "Ajouter des fichiers"}
            <Input
              type="file"
              ref={attachmentInputRef}
              multiple
              accept="image/jpeg,image/png,image/gif,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                void upload(e.target.files);
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>
        {files.length === 0 ? (
          <button
            type="button"
            onClick={() => attachmentInputRef.current?.click()}
            className="flex w-full flex-col items-center px-5 py-12 text-center transition-colors hover:bg-muted/30"
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Upload className="h-6 w-6" />
            </span>
            <span className="mt-4 font-bold">
              Ajoutez des images ou documents
            </span>
            <span className="mt-1 text-sm text-muted-foreground">
              Images et PDF s’affichent ici. Glissez aussi vos fichiers dans
              cette zone.
            </span>
          </button>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
            {files.map((file) => (
              <AttachmentCard
                key={file.id}
                file={file}
                onPreview={() => setPreviewFile(file)}
                onRemove={() => setFileToDelete(file)}
              />
            ))}
          </div>
        )}
      </section>

      {previewFile && (
        <AttachmentPreview
          file={previewFile}
          onClose={() => setPreviewFile(null)}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteReport}
        title="Supprimer ce rapport ?"
        description="Le rapport, ses pièces jointes et leurs fichiers seront définitivement supprimés."
        confirmLabel="Supprimer le rapport"
        onClose={() => setConfirmDeleteReport(false)}
        onConfirm={remove}
      />
      <ConfirmDialog
        open={!!fileToDelete}
        title="Supprimer cette pièce jointe ?"
        description={
          fileToDelete
            ? `Le fichier « ${fileToDelete.fileName} » sera définitivement supprimé du rapport.`
            : undefined
        }
        confirmLabel="Supprimer le fichier"
        onClose={() => setFileToDelete(null)}
        onConfirm={async () => {
          if (fileToDelete) await removeFile(fileToDelete.id);
        }}
      />
    </div>
  );
}

function canPreview(file: Attachment) {
  return [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
  ].includes(file.fileType.toLowerCase());
}

function isPreviewImage(file: Attachment) {
  return file.fileType.toLowerCase().startsWith("image/") && canPreview(file);
}

function AttachmentCard({
  file,
  onPreview,
  onRemove,
}: {
  file: Attachment;
  onPreview: () => void;
  onRemove: () => void;
}) {
  const image = isPreviewImage(file);
  const previewable = canPreview(file);
  const isPdf = file.fileType.toLowerCase() === "application/pdf";
  return (
    <article className="group overflow-hidden rounded-2xl border bg-background transition-all hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={previewable ? onPreview : undefined}
        disabled={!previewable}
        className={`relative block aspect-[16/10] w-full overflow-hidden bg-muted/60 text-left ${previewable ? "cursor-zoom-in" : "cursor-default"}`}
        aria-label={previewable ? `Prévisualiser ${file.fileName}` : undefined}
      >
        {image ? (
          <img
            src={apiPreviewAttachmentUrl(file.id)}
            alt={`Aperçu de ${file.fileName}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-3 text-primary">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-card shadow-sm">
              {isPdf ? (
                <FileText className="h-7 w-7" />
              ) : (
                <FileImage className="h-7 w-7" />
              )}
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              {isPdf
                ? "Document PDF"
                : file.fileType.split("/").pop()?.toUpperCase() || "FICHIER"}
            </span>
          </span>
        )}
        {previewable && (
          <span className="absolute bottom-2 right-2 grid h-9 w-9 place-items-center rounded-xl bg-slate-950/75 text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
            <Eye className="h-4 w-4" />
          </span>
        )}
      </button>
      <div className="p-3.5">
        <p className="truncate text-sm font-bold" title={file.fileName}>
          {file.fileName}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatSize(file.fileSize)} <span aria-hidden="true">·</span>{" "}
          {fmtShort(file.createdAt)}
        </p>
        <div className="mt-3 flex items-center gap-2">
          {previewable && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="flex-1"
              onClick={onPreview}
            >
              <Eye /> Aperçu
            </Button>
          )}
          <a
            href={apiDownloadAttachmentUrl(file.id)}
            download={file.fileName}
            aria-label={`Télécharger ${file.fileName}`}
            title="Télécharger"
            className="grid h-9 w-9 place-items-center rounded-lg border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Download className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Supprimer ${file.fileName}`}
            title="Supprimer"
            className="grid h-9 w-9 place-items-center rounded-lg border text-muted-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

function AttachmentPreview({
  file,
  onClose,
}: {
  file: Attachment;
  onClose: () => void;
}) {
  const url = apiPreviewAttachmentUrl(file.id);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Aperçu de ${file.fileName}`}
        className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-card shadow-2xl"
      >
        <header className="flex min-w-0 items-center gap-3 border-b px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold sm:text-base">
              {file.fileName}
            </h2>
            <p className="text-xs text-muted-foreground">
              {formatSize(file.fileSize)} · {file.fileType}
            </p>
          </div>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="grid h-9 w-9 place-items-center rounded-lg border hover:bg-muted"
            aria-label="Ouvrir dans un nouvel onglet"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          <a
            href={apiDownloadAttachmentUrl(file.id)}
            download={file.fileName}
            className="grid h-9 w-9 place-items-center rounded-lg border hover:bg-muted"
            aria-label="Télécharger"
          >
            <Download className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg border hover:bg-muted"
            aria-label="Fermer l’aperçu"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto bg-slate-950/5 p-3 sm:p-5">
          {file.fileType.toLowerCase() === "application/pdf" ? (
            <iframe
              src={url}
              title={`Aperçu de ${file.fileName}`}
              className="h-[76vh] w-full rounded-lg bg-white"
            />
          ) : (
            <img
              src={url}
              alt={file.fileName}
              loading="lazy"
              decoding="async"
              className="mx-auto max-h-[78vh] max-w-full rounded-lg object-contain"
            />
          )}
        </div>
      </section>
    </div>
  );
}

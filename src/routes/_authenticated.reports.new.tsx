import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ReportForm } from "@/components/ReportForm";
import { emptyReport } from "@/lib/report";
import {
  apiCreateReport,
  apiGetProfile,
  apiGetProjects,
  apiGetReportByDate,
  apiUpdateReport,
  type DailyReport,
  type Profile,
  type Project,
  type ReportInput,
} from "@/lib/api";
import { iso } from "@/lib/dates";
import { fullName } from "@/lib/format";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/_authenticated/reports/new")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { date?: string | undefined } => ({
    date:
      typeof search["date"] === "string" && search["date"]
        ? search["date"]
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Nouveau rapport journalier — rapMake" },
      {
        name: "description",
        content: "Saisissez le rapport de votre journée de stage.",
      },
      { property: "og:title", content: "Nouveau rapport journalier — rapMake" },
      {
        property: "og:description",
        content: "Saisissez le rapport de votre journée de stage.",
      },
    ],
  }),
  component: NewReport,
});

function NewReport() {
  const { date } = Route.useSearch();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [initial, setInitial] = useState<ReportInput | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [duplicate, setDuplicate] = useState<DailyReport | null>(null);
  const draftId = useRef<string | null>(null);
  const checkSequence = useRef(0);
  const currentTarget = useRef<{
    reportDate: string;
    projectId: string | null;
  } | null>(null);

  const checkDuplicate = useCallback(
    async (nextDate: string, nextProjectId: string | null) => {
      if (!nextDate) {
        setDuplicate(null);
        return;
      }
      const sequence = ++checkSequence.current;
      try {
        const existing = await apiGetReportByDate(nextDate, nextProjectId);
        if (sequence !== checkSequence.current) return;
        setDuplicate(
          existing && existing.id !== draftId.current ? existing : null,
        );
      } catch {
        if (sequence === checkSequence.current) setDuplicate(null);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const targetDate = date ?? iso(new Date());
    draftId.current = null;
    setLoading(true);
    setDuplicate(null);
    Promise.all([apiGetProfile(), apiGetProjects()])
      .then(([loadedProfile, loadedProjects]) => {
        if (!active) return;
        const nextInitial: ReportInput = {
          ...emptyReport(targetDate),
          includeSignature: Boolean(loadedProfile?.signatureImage),
          signerName:
            loadedProfile?.signatureName?.trim() ||
            fullName(loadedProfile) ||
            null,
          signerRole:
            loadedProfile?.signatureRole?.trim() ||
            loadedProfile?.position?.trim() ||
            null,
          signatureDate: targetDate,
          includeSupervisorSignature: Boolean(
            loadedProfile?.supervisorSignatureImage,
          ),
          supervisorSignerName:
            loadedProfile?.supervisorSignatureName?.trim() ||
            loadedProfile?.supervisor?.trim() ||
            null,
          supervisorSignerRole:
            loadedProfile?.supervisorSignatureRole?.trim() || "Maître de stage",
          supervisorSignatureDate: targetDate,
        };
        setProfile(loadedProfile);
        setProjects(loadedProjects);
        setInitial(nextInitial);
        currentTarget.current = {
          reportDate: targetDate,
          projectId: null,
        };
        void checkDuplicate(targetDate, null);
      })
      .catch((error) => {
        if (active) {
          toast.error(
            error instanceof Error
              ? error.message
              : "Impossible de charger le formulaire",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, checkDuplicate]);

  const handleChangeReport = useCallback(
    (next: ReportInput) => {
      const previous = currentTarget.current;
      if (
        !previous ||
        previous.reportDate !== next.reportDate ||
        previous.projectId !== (next.projectId ?? null)
      ) {
        const target = {
          reportDate: next.reportDate,
          projectId: next.projectId ?? null,
        };
        currentTarget.current = target;
        void checkDuplicate(target.reportDate, target.projectId);
      }
    },
    [checkDuplicate],
  );

  const autoSave = useCallback(
    async (report: ReportInput) => {
      const draft = { ...report, status: "brouillon" as const };
      try {
        if (draftId.current) {
          await apiUpdateReport(draftId.current, draft);
        } else {
          const created = await apiCreateReport(draft);
          draftId.current = created.id;
          setDuplicate(null);
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes("existe déjà")) {
          await checkDuplicate(report.reportDate, report.projectId ?? null);
        }
        throw error;
      }
    },
    [checkDuplicate],
  );

  async function save(report: ReportInput) {
    setSaving(true);
    try {
      const saved = draftId.current
        ? await apiUpdateReport(draftId.current, report)
        : await apiCreateReport(report);
      draftId.current = saved.id;
      toast.success("Rapport enregistré");
      navigate({ to: "/reports/$id", params: { id: saved.id } });
    } catch (error) {
      if (error instanceof Error && error.message.includes("existe déjà")) {
        await checkDuplicate(report.reportDate, report.projectId ?? null);
      }
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !initial) return <Loader />;

  const duplicateProject = duplicate?.projectId
    ? projects.find((project) => project.id === duplicate.projectId)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Rapport journalier</h1>
        <p className="text-muted-foreground">
          Vous pourrez ajouter des pièces jointes après l'enregistrement.
          Associez ce rapport à un projet et personnalisez les chapitres dans la
          configuration.
        </p>
      </div>
      {duplicate && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p>
            {duplicate.projectId
              ? `Un rapport existe déjà pour ${duplicateProject ? `le projet « ${duplicateProject.name} »` : "ce projet"} à cette date. Ouvrez-le pour le modifier ou choisissez un autre projet.`
              : "Un rapport existe déjà pour cette date (sans projet). Ouvrez-le pour le modifier ou choisissez un projet."}
          </p>
          <Link
            to="/reports/$id"
            params={{ id: duplicate.id }}
            className="font-bold underline underline-offset-4"
          >
            Ouvrir le rapport
          </Link>
        </div>
      )}
      <ReportForm
        initial={initial}
        onSubmit={save}
        onAutoSave={autoSave}
        onChangeReport={handleChangeReport}
        submitDisabled={!!duplicate}
        saving={saving}
        projects={projects}
        profile={profile}
        reportConfig={profile?.reportConfig}
      />
    </div>
  );
}

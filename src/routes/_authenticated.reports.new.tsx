import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ReportForm } from "@/components/ReportForm";
import { emptyReport } from "@/lib/report";
import {
  apiCreateReport,
  apiGetReportByDate,
  apiUpdateReport,
  type DailyReport,
  type ReportInput,
} from "@/lib/api";
import { iso } from "@/lib/dates";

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
  const [saving, setSaving] = useState(false);
  const [duplicate, setDuplicate] = useState<DailyReport | null>(null);
  const draftId = useRef<string | null>(null);

  const checkDate = useCallback(async (nextDate: string) => {
    if (!nextDate) {
      setDuplicate(null);
      return;
    }
    try {
      const existing = await apiGetReportByDate(nextDate);
      setDuplicate(
        existing && existing.id !== draftId.current ? existing : null,
      );
    } catch {
      setDuplicate(null);
    }
  }, []);

  useEffect(() => {
    void checkDate(date ?? iso(new Date()));
  }, [date, checkDate]);

  const autoSave = useCallback(async (report: ReportInput) => {
    const draft = { ...report, status: "brouillon" as const };
    if (draftId.current) {
      await apiUpdateReport(draftId.current, draft);
    } else {
      const created = await apiCreateReport(draft);
      draftId.current = created.id;
      setDuplicate(null);
    }
  }, []);

  async function save(report: ReportInput) {
    setSaving(true);
    try {
      const created = draftId.current
        ? await apiUpdateReport(draftId.current, report)
        : await apiCreateReport(report);
      toast.success("Rapport enregistré");
      navigate({ to: "/reports/$id", params: { id: created.id } });
    } catch (error) {
      if (error instanceof Error && error.message.includes("existe déjà")) {
        await checkDate(report.reportDate);
      }
      toast.error(error instanceof Error ? error.message : "Erreur");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Rapport journalier</h1>
        <p className="text-muted-foreground">
          Vous pourrez ajouter des pièces jointes après l'enregistrement.
        </p>
      </div>
      {duplicate && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p>
            Un rapport existe déjà pour cette date. Ouvrez-le pour le modifier.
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
        initial={emptyReport(date ?? iso(new Date()))}
        onSubmit={save}
        onAutoSave={autoSave}
        onDateChange={checkDate}
        submitDisabled={!!duplicate}
        saving={saving}
      />
    </div>
  );
}

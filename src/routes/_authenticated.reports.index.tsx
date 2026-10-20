import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import {
  apiDailyPdfUrl,
  apiGetReports,
  apiSearchAttachmentReportIds,
  type DailyReport,
  type ReportStatus,
} from "@/lib/api";
import { fmtLong } from "@/lib/dates";
import { STATUS_LABEL } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/_authenticated/reports/")({
  head: () => ({
    meta: [
      { title: "Historique des rapports — rapMake" },
      {
        name: "description",
        content: "Tous vos rapports journaliers de stage.",
      },
      { property: "og:title", content: "Historique des rapports — rapMake" },
      {
        property: "og:description",
        content: "Tous vos rapports journaliers de stage.",
      },
    ],
  }),
  component: ReportsList,
});

const STATUS_STYLE: Record<ReportStatus, string> = {
  brouillon: "bg-accent/15 text-accent",
  termine: "bg-success/15 text-success",
  archive: "bg-muted text-muted-foreground",
};

function ReportsList() {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReportStatus | "all">("all");
  const [loading, setLoading] = useState(true);
  const [attachmentMatches, setAttachmentMatches] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    apiGetReports()
      .then(setReports)
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Erreur"),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) {
      setAttachmentMatches(new Set());
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      apiSearchAttachmentReportIds(normalized)
        .then((ids) => {
          if (active) setAttachmentMatches(new Set(ids));
        })
        .catch(() => {
          if (active) setAttachmentMatches(new Set());
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const filtered = useMemo(
    () =>
      reports.filter((report) => {
        if (status !== "all" && report.status !== status) return false;
        if (!query) return true;
        const haystack = [
          report.reportDate,
          new Date(`${report.reportDate}T00:00:00`).toLocaleDateString("fr-FR"),
          report.keyUpdate,
          report.summary,
          report.difficulties,
          report.solutions,
          ...report.tasks,
          ...report.technologies,
        ]
          .join(" ")
          .toLowerCase();
        return (
          haystack.includes(query.toLowerCase()) ||
          attachmentMatches.has(report.id)
        );
      }),
    [reports, status, query, attachmentMatches],
  );

  if (loading) return <Loader />;

  const filters: { value: ReportStatus | "all"; label: string }[] = [
    { value: "all", label: "Tout" },
    { value: "brouillon", label: "Brouillons" },
    { value: "termine", label: "Terminés" },
    { value: "archive", label: "Archivés" },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Votre historique
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Rapports journaliers
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Retrouvez et reprenez facilement vos journées de stage.
          </p>
        </div>
        <Button asChild className="h-11">
          <Link to="/reports/new">
            <Plus className="h-4 w-4" /> Nouveau
          </Link>
        </Button>
      </div>
      <div className="flex flex-col gap-4 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              className="h-11 rounded-xl border-0 bg-muted/70 pl-10 shadow-none focus-visible:bg-background"
              placeholder="Rechercher un contenu, une date ou un fichier…"
              aria-label="Rechercher dans les rapports et les pièces jointes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <span className="text-sm text-muted-foreground">
            <strong className="text-foreground">{filtered.length}</strong>{" "}
            résultat{filtered.length > 1 ? "s" : ""} sur {reports.length}
          </span>
        </div>
        <div
          className="flex gap-1 overflow-x-auto rounded-xl bg-muted/70 p-1"
          role="group"
          aria-label="Filtrer par statut"
        >
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              aria-pressed={status === filter.value}
              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition-all sm:px-4 ${status === filter.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Search className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-bold">
            {reports.length
              ? "Aucun résultat"
              : "Votre historique commence ici"}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            {reports.length
              ? "Modifiez votre recherche ou choisissez un autre filtre."
              : "Créez votre premier rapport pour garder une trace de votre progression."}
          </p>
          {!reports.length && (
            <Button asChild className="mt-5">
              <Link to="/reports/new">
                <Plus /> Créer un rapport
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="divide-y overflow-hidden rounded-3xl border bg-card shadow-sm">
          {filtered.map((report) => (
            <div
              key={report.id}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-muted/40 sm:px-5"
            >
              <Link
                to="/reports/$id"
                params={{ id: report.id }}
                className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="font-medium capitalize">
                  {fmtLong(report.reportDate)}
                </div>
                <div className="truncate text-sm text-muted-foreground">
                  {report.keyUpdate || report.summary || "—"}
                </div>
              </Link>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[report.status]}`}
              >
                {STATUS_LABEL[report.status]}
              </span>
              <Button size="icon" variant="ghost" asChild>
                <a
                  href={apiDailyPdfUrl(report.id)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Télécharger le PDF"
                >
                  <Download className="h-4 w-4" />
                </a>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

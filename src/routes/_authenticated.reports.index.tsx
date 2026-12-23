import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import {
  apiDailyPdfUrl,
  apiGetProjects,
  apiGetReports,
  apiSearchAttachmentReportIds,
  type DailyReport,
  type Project,
  type ReportStatus,
} from "@/lib/api";
import { fmtLong } from "@/lib/dates";
import { STATUS_LABEL } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/_authenticated/reports/")({
  validateSearch: (search: Record<string, unknown>): { projectId?: string } => {
    const projectId = search["projectId"];
    return typeof projectId === "string" && projectId ? { projectId } : {};
  },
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
  const search = Route.useSearch();
  const [initialProjectId] = useState(() => search.projectId ?? "all");
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReportStatus | "all">("all");
  const [projectFilter, setProjectFilter] = useState(initialProjectId);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [attachmentMatches, setAttachmentMatches] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([apiGetReports(), apiGetProjects()])
      .then(([items, loadedProjects]) => {
        if (!active) return;
        setReports(items);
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
  }, []);

  useEffect(() => {
    setPage(1);
  }, [query, status, projectFilter, from, to]);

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

  const projectById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );

  const filtered = useMemo(
    () =>
      reports.filter((report) => {
        if (status !== "all" && report.status !== status) return false;
        if (projectFilter === "none" && report.projectId) return false;
        if (
          projectFilter !== "all" &&
          projectFilter !== "none" &&
          report.projectId !== projectFilter
        ) {
          return false;
        }
        if (from && report.reportDate < from) return false;
        if (to && report.reportDate > to) return false;
        if (!query) return true;
        const project = report.projectId
          ? projectById.get(report.projectId)
          : null;
        const customValues = Object.values(report.customFields ?? {}).flatMap(
          (value) => (Array.isArray(value) ? value : [value]),
        );
        const haystack = [
          report.reportDate,
          new Date(`${report.reportDate}T00:00:00`).toLocaleDateString("fr-FR"),
          report.keyUpdate,
          report.summary,
          report.difficulties,
          report.solutions,
          report.helpDetails,
          report.comments,
          project?.name,
          project?.code,
          ...report.tasks,
          ...report.technologies,
          ...(customValues.filter(
            (value) => typeof value === "string",
          ) as string[]),
        ]
          .join(" ")
          .toLowerCase();
        return (
          haystack.includes(query.toLowerCase()) ||
          attachmentMatches.has(report.id)
        );
      }),
    [
      reports,
      status,
      projectFilter,
      from,
      to,
      query,
      attachmentMatches,
      projectById,
    ],
  );

  const PAGE_SIZE = 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const paged = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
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
              placeholder="Rechercher un contenu, une date, un projet ou un fichier…"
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
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-muted-foreground">
            Projet
            <select
              aria-label="Filtrer par projet"
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              className="mt-1 block h-10 w-56 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="all">Tous les projets</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                  {project.code ? ` (${project.code})` : ""}
                  {project.archived ? " — archivé" : ""}
                </option>
              ))}
              {projectFilter !== "all" &&
                projectFilter !== "none" &&
                !projectById.has(projectFilter) && (
                  <option value={projectFilter}>Projet sélectionné</option>
                )}
              <option value="none">Sans projet</option>
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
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
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold text-muted-foreground">
              Du
              <Input
                type="date"
                aria-label="Date de début"
                value={from}
                max={to || undefined}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 h-10 w-36"
              />
            </label>
            <label className="text-xs font-semibold text-muted-foreground">
              Au
              <Input
                type="date"
                aria-label="Date de fin"
                value={to}
                min={from || undefined}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 h-10 w-36"
              />
            </label>
            {(from ||
              to ||
              status !== "all" ||
              projectFilter !== "all" ||
              query) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-10"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setProjectFilter("all");
                  setFrom("");
                  setTo("");
                }}
              >
                Réinitialiser
              </Button>
            )}
          </div>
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
          {paged.map((report) => (
            <div
              key={report.id}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-muted/40 sm:px-5"
            >
              <Link
                to="/reports/$id"
                params={{ id: report.id }}
                className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium capitalize">
                    {fmtLong(report.reportDate)}
                  </span>
                  {(() => {
                    const project = report.projectId
                      ? projectById.get(report.projectId)
                      : null;
                    return project ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 text-[11px] font-semibold">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: project.color }}
                          aria-hidden="true"
                        />
                        {project.name}
                      </span>
                    ) : null;
                  })()}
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
      {filtered.length > PAGE_SIZE && (
        <nav
          aria-label="Pagination des rapports"
          className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-sm"
        >
          <span className="text-muted-foreground">
            Page {currentPage} sur {pageCount}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Précédent
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
            >
              Suivant
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}

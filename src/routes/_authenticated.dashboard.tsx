import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { eachDayOfInterval, format, isWeekend, startOfWeek } from "date-fns";
import { fr } from "date-fns/locale";
import {
  ArrowRight,
  Check,
  Circle,
  Plus,
  UserCog,
  FileText,
  CalendarCheck2,
  Clock,
  FolderKanban,
  GraduationCap,
  PenLine,
  Hand,
} from "lucide-react";
import {
  apiGetProfile,
  apiGetProjects,
  apiGetReports,
  apiGetStageDocuments,
  apiGetStageMilestones,
  type DailyReport,
  type Profile,
  type Project,
  type StageDocument,
  type StageMilestone,
} from "@/lib/api";
import { fmtLong, fmtShort, iso, weekDays } from "@/lib/dates";
import { STATUS_LABEL } from "@/lib/format";
import {
  countOverdue,
  documentsSummary,
  formatHours,
  hoursProgress,
  milestonesSummary,
  totalHoursFromReports,
} from "@/lib/stage";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/Loader";
import { readReminderSettings } from "@/lib/reminders";
import { showLocalNotification } from "@/lib/pwa";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Tableau de bord — rapMake" },
      {
        name: "description",
        content: "Vue d'ensemble de vos rapports de stage.",
      },
      { property: "og:title", content: "Tableau de bord — rapMake" },
      {
        property: "og:description",
        content: "Vue d'ensemble de vos rapports de stage.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [documents, setDocuments] = useState<StageDocument[]>([]);
  const [milestones, setMilestones] = useState<StageMilestone[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiGetProfile(),
      apiGetReports(),
      apiGetProjects(),
      apiGetStageDocuments(),
      apiGetStageMilestones(),
    ])
      .then(
        ([
          loadedProfile,
          loadedReports,
          loadedProjects,
          loadedDocuments,
          loadedMilestones,
        ]) => {
          setProfile(loadedProfile);
          setReports(loadedReports);
          setProjects(loadedProjects);
          setDocuments(loadedDocuments);
          setMilestones(loadedMilestones);
        },
      )
      .catch((error) => console.error(error))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    const checkReminder = () => {
      const reminder = readReminderSettings();
      const now = new Date();
      const today = iso(now);
      if (
        !reminder.enabled ||
        !reminder.weekdays.includes(now.getDay()) ||
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` <
          reminder.time ||
        reports.some((report) => report.reportDate === today)
      )
        return;
      const key = `rapmake.reminder-shown.${today}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
      void showLocalNotification("Rapport du jour", {
        body: "Pensez à compléter votre rapport de stage.",
        icon: "/icon-192.png",
        tag: "rapmake-daily-reminder",
      }).then((shown) => {
        if (!shown) {
          toast.info("Pensez à compléter votre rapport de stage aujourd'hui.");
        }
      });
    };
    checkReminder();
    const timer = window.setInterval(checkReminder, 60_000);
    return () => window.clearInterval(timer);
  }, [loading, reports]);

  if (loading) return <Loader />;

  const today = iso(new Date());
  const todayReports = reports.filter((r) => r.reportDate === today);
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const projectStats = projects.map((project) => {
    const projectReports = reports.filter(
      (report) => report.projectId === project.id,
    );
    const lastReport = projectReports[0];
    return {
      project,
      count: projectReports.length,
      hours: totalHoursFromReports(projectReports),
      lastDate: lastReport?.reportDate ?? null,
    };
  });
  const unassignedCount = reports.filter((report) => !report.projectId).length;
  const dates = new Set(reports.map((r) => r.reportDate));
  const weeks = new Set(
    reports.map((r) =>
      iso(
        startOfWeek(new Date(r.reportDate + "T00:00:00"), { weekStartsOn: 1 }),
      ),
    ),
  );
  const days = weekDays(new Date());
  const stageStart = profile?.startDate
    ? new Date(`${profile.startDate}T00:00:00`)
    : null;
  const stageEnd = profile?.endDate
    ? new Date(`${profile.endDate}T00:00:00`)
    : null;
  const todayDate = new Date(`${today}T00:00:00`);
  const stageDates =
    stageStart && stageEnd && stageStart <= stageEnd
      ? eachDayOfInterval({ start: stageStart, end: stageEnd })
      : [];
  const elapsedStageDays = stageDates.filter(
    (day) => day <= todayDate && !isWeekend(day),
  );
  const documentedStageDays = new Set(
    reports
      .filter((report) => {
        const day = new Date(`${report.reportDate}T00:00:00`);
        return (
          day >= (stageStart ?? day) &&
          day <= (stageEnd ?? todayDate) &&
          day <= todayDate &&
          !isWeekend(day)
        );
      })
      .map((report) => report.reportDate),
  ).size;
  const progress = elapsedStageDays.length
    ? Math.min(
        100,
        Math.round((documentedStageDays / elapsedStageDays.length) * 100),
      )
    : 0;
  const totalHours = totalHoursFromReports(reports);
  const hourStats = hoursProgress(totalHours, profile?.targetHours);
  const docStats = documentsSummary(documents);
  const milestoneStats = milestonesSummary(milestones);
  const overdue = countOverdue(documents, milestones, today);

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-sidebar px-6 py-8 text-sidebar-foreground shadow-xl shadow-slate-900/10 sm:px-9 sm:py-10">
        <div className="absolute -right-10 -top-24 -z-10 h-72 w-72 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute -bottom-32 right-1/3 -z-10 h-56 w-56 rounded-full bg-sidebar-primary/10 blur-3xl" />
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-sidebar-foreground/55">
          {format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Bonjour {profile?.firstName || "Stagiaire"}{" "}
              <Hand
                aria-hidden="true"
                className="ml-1 inline h-6 w-6 -rotate-12 text-sidebar-primary"
              />
            </h1>
            <p className="mt-2 max-w-xl text-sm text-sidebar-foreground/65 sm:text-base">
              Gardez une trace claire de votre progression, jour après jour.
            </p>
          </div>
          <Button
            asChild
            className="h-11 rounded-xl bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"
          >
            <Link to="/reports/new">
              <Plus /> Rédiger mon rapport
            </Link>
          </Button>
        </div>
      </section>

      {(!profile?.firstName ||
        !profile?.school ||
        !profile?.startDate ||
        !profile?.endDate) && (
        <Link
          to="/settings"
          className="flex items-center gap-4 rounded-lg border border-accent/40 bg-accent/10 p-4 hover:bg-accent/15"
        >
          <UserCog className="h-6 w-6 text-accent" />
          <div className="flex-1">
            <div className="font-semibold">
              Complétez vos informations de stage
            </div>
            <div className="text-sm text-muted-foreground">
              Elles apparaîtront automatiquement dans vos PDF et votre dossier
              de stage.
            </div>
          </div>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          value={reports.length}
          label="Rapports journaliers"
          icon={<FileText />}
          detail="Depuis le début du stage"
        />
        <Stat
          value={weeks.size}
          label="Semaines couvertes"
          icon={<CalendarCheck2 />}
          detail="Avec au moins un rapport"
        />
        <Stat
          value={reports.filter((r) => r.status === "brouillon").length}
          label="Brouillons"
          icon={<PenLine />}
          detail="À finaliser"
        />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border bg-card p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Heures réalisées
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold">
                {formatHours(totalHours)}
              </h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          {profile?.targetHours ? (
            <>
              <div
                className="mt-4 h-3 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label="Progression des heures"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={hourStats.percent}
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${hourStats.percent}%` }}
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {hourStats.percent} % de l'objectif de{" "}
                {formatHours(profile.targetHours)}
                {hourStats.remaining !== null
                  ? ` · reste ${formatHours(hourStats.remaining)}`
                  : ""}
                .
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Définissez votre objectif d'heures dans les paramètres pour suivre
              votre progression.{" "}
              <Link
                to="/settings"
                className="font-semibold text-primary hover:underline"
              >
                Paramètres
              </Link>
            </p>
          )}
        </div>

        <div className="rounded-3xl border bg-card p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Dossier de stage
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold">
                {docStats.valide} / {docStats.total} documents validés
              </h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <GraduationCap className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-muted px-3 py-1 text-muted-foreground">
              {docStats.aFaire} à faire
            </span>
            <span className="rounded-full bg-accent/15 px-3 py-1 text-accent">
              {docStats.enCours} en cours
            </span>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">
              {milestoneStats.termines} / {milestoneStats.total} jalons terminés
            </span>
            {overdue > 0 && (
              <span className="rounded-full bg-destructive/10 px-3 py-1 text-destructive">
                {overdue} échéance{overdue > 1 ? "s" : ""} dépassée
                {overdue > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/dossier"
              className="text-sm font-medium text-accent hover:underline"
            >
              Ouvrir le dossier de stage →
            </Link>
            <Link
              to="/dossier"
              className="text-xs font-medium text-muted-foreground hover:underline"
            >
              Relevé mensuel & exports
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Progression du stage
            </p>
            <h2 className="mt-1 text-xl font-bold">Jours documentés</h2>
          </div>
          {stageDates.length > 0 && (
            <span className="text-2xl font-bold text-primary">{progress}%</span>
          )}
        </div>
        {stageDates.length > 0 ? (
          <>
            <div
              className="mt-4 h-3 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Progression documentée"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {documentedStageDays} jour{documentedStageDays > 1 ? "s" : ""}{" "}
              documenté{documentedStageDays > 1 ? "s" : ""} sur{" "}
              {elapsedStageDays.length} jour
              {elapsedStageDays.length > 1 ? "s" : ""} ouvré
              {elapsedStageDays.length > 1 ? "s" : ""} écoulé
              {elapsedStageDays.length > 1 ? "s" : ""}.
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Renseignez les dates de début et de fin de stage pour suivre votre
            progression.{" "}
            <Link
              to="/settings"
              className="font-semibold text-primary hover:underline"
            >
              Compléter mon profil
            </Link>
          </p>
        )}
      </section>

      <section className="rounded-3xl border bg-card p-6 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <FolderKanban className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Suivi parallèle
              </p>
              <h2 className="mt-0.5 text-xl font-bold">Suivi par projet</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Comparez le nombre de rapports et les heures réalisées pour
                chaque projet suivi sur la même période.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/config">
              <FolderKanban className="h-4 w-4" /> Gérer les projets
            </Link>
          </Button>
        </div>
        {projects.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed bg-background/40 px-4 py-5 text-sm text-muted-foreground">
            Créez un ou deux projets dans la{" "}
            <Link
              to="/config"
              className="font-semibold text-primary hover:underline"
            >
              configuration
            </Link>{" "}
            pour suivre leur avancement séparément dans vos rapports et vos PDF.
          </p>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projectStats.map(({ project, count, hours, lastDate }) => (
              <Link
                key={project.id}
                to="/reports"
                search={{ projectId: project.id }}
                className={`block rounded-2xl border bg-background/50 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${project.archived ? "opacity-70" : ""}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border"
                    style={{ backgroundColor: project.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-semibold">{project.name}</span>
                  {project.code && (
                    <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {project.code}
                    </span>
                  )}
                  {project.archived && (
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      Archivé
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-3">
                  <span className="font-display text-2xl font-bold">
                    {count}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    rapport{count > 1 ? "s" : ""} · {formatHours(hours)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {lastDate
                    ? `Dernier rapport : ${fmtShort(lastDate)}`
                    : "Aucun rapport pour ce projet"}
                </p>
              </Link>
            ))}
            {unassignedCount > 0 && (
              <Link
                to="/reports"
                search={{ projectId: "none" }}
                className="block rounded-2xl border border-dashed bg-background/40 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full border bg-muted" />
                  <span className="font-semibold">Sans projet</span>
                </div>
                <div className="mt-3 flex items-baseline gap-3">
                  <span className="font-display text-2xl font-bold">
                    {unassignedCount}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    rapport{unassignedCount > 1 ? "s" : ""} général
                    {unassignedCount > 1 ? "ux" : ""}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Attribuez-les à un projet depuis leur fiche.
                </p>
              </Link>
            )}
          </div>
        )}
      </section>

      <div className="min-w-0 rounded-3xl border bg-card p-6 shadow-sm sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <PenLine className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Aujourd'hui
            </p>
            <h2 className="text-xl font-bold">Rapport du jour</h2>
          </div>
        </div>
        {todayReports.length > 0 ? (
          <div className="mt-4 space-y-3">
            {todayReports.map((todayReport) => {
              const project = todayReport.projectId
                ? projectById.get(todayReport.projectId)
                : null;
              return (
                <div
                  key={todayReport.id}
                  className="flex min-w-0 flex-col items-start gap-4 rounded-2xl border bg-background/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      {project ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-semibold">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: project.color }}
                            aria-hidden="true"
                          />
                          {project.name}
                        </span>
                      ) : (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                          Sans projet
                        </span>
                      )}
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                        {STATUS_LABEL[todayReport.status]}
                      </span>
                    </div>
                    <p
                      title={todayReport.keyUpdate || "Rapport enregistré"}
                      className="line-clamp-3 min-w-0 max-w-full break-words text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]"
                    >
                      {todayReport.keyUpdate || "Rapport enregistré"}
                    </p>
                  </div>
                  <Button asChild variant="outline" className="shrink-0">
                    <Link to="/reports/$id" params={{ id: todayReport.id }}>
                      Ouvrir
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 max-w-full flex-1 break-words text-sm leading-relaxed text-muted-foreground">
              Vous n'avez pas encore rempli votre rapport aujourd'hui.
            </p>
            <Button asChild className="shrink-0">
              <Link to="/reports/new">
                <Plus className="h-4 w-4" /> Ajouter mon rapport
              </Link>
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-7">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Cette semaine</h2>
          <Link
            to="/weekly"
            className="text-sm font-medium text-accent hover:underline"
          >
            Rapport hebdomadaire →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {days.map((day) => {
            const done = dates.has(iso(day));
            return (
              <div
                key={iso(day)}
                className={`rounded-2xl border p-3 text-center transition-colors ${done ? "border-success/30 bg-success/10" : "bg-background/50 hover:bg-muted/70"}`}
              >
                <div className="text-xs capitalize text-muted-foreground">
                  {format(day, "EEE", { locale: fr })}
                </div>
                <div className="font-display text-lg font-bold">
                  {format(day, "d")}
                </div>
                {done ? (
                  <Check className="mx-auto h-4 w-4 text-success" />
                ) : (
                  <Circle className="mx-auto h-4 w-4 text-muted-foreground/40" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {reports.length > 0 && (
        <div>
          <h2 className="mb-3 text-xl font-bold">Derniers rapports</h2>
          <div className="divide-y overflow-hidden rounded-3xl border bg-card shadow-sm">
            {reports.slice(0, 5).map((report) => (
              <Link
                key={report.id}
                to="/reports/$id"
                params={{ id: report.id }}
                className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/50 sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium capitalize">
                      {fmtLong(report.reportDate)}
                    </span>
                    {report.projectId &&
                      (() => {
                        const project = projectById.get(report.projectId);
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
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {STATUS_LABEL[report.status]}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({
  value,
  label,
  icon,
  detail,
}: {
  value: number;
  label: string;
  icon: React.ReactNode;
  detail: string;
}) {
  return (
    <div className="rounded-3xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div className="font-display text-4xl font-bold tracking-tight">
          {value}
        </div>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-primary">
          {icon}
        </span>
      </div>
      <div className="mt-2 text-sm font-bold">{label}</div>
      <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

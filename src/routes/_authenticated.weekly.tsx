import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  addWeeks,
  differenceInCalendarWeeks,
  format,
  startOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  FileDown,
} from "lucide-react";
import { toast } from "sonner";
import {
  apiGetProfile,
  apiGetReports,
  apiWeeklyPdfUrl,
  type DailyReport,
  type Profile,
} from "@/lib/api";
import { fmtShort, iso, parseDate, weekDays } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/_authenticated/weekly")({
  head: () => ({
    meta: [
      { title: "Rapports hebdomadaires — rapMake" },
      {
        name: "description",
        content:
          "Regroupez vos journées et générez le rapport hebdomadaire PDF.",
      },
      { property: "og:title", content: "Rapports hebdomadaires — rapMake" },
      {
        property: "og:description",
        content:
          "Regroupez vos journées et générez le rapport hebdomadaire PDF.",
      },
    ],
  }),
  component: Weekly,
});

function Weekly() {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([apiGetReports(), apiGetProfile()])
      .then(([loadedReports, loadedProfile]) => {
        setReports(loadedReports);
        setProfile(loadedProfile);
      })
      .catch((error) =>
        toast.error(error instanceof Error ? error.message : "Erreur"),
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;

  const reference = addWeeks(new Date(), offset);
  const days = weekDays(reference);
  const monday = startOfWeek(reference, { weekStartsOn: 1 });
  const nextMonday = addWeeks(monday, 1);
  const weekReports = reports.filter(
    (r) => r.reportDate >= iso(monday) && r.reportDate < iso(nextMonday),
  );
  const byDate = new Map(weekReports.map((r) => [r.reportDate, r]));
  const weekNo = profile?.startDate
    ? differenceInCalendarWeeks(monday, parseDate(profile.startDate), {
        weekStartsOn: 1,
      }) + 1
    : undefined;
  const from = iso(days[0]);
  const to = iso(days[4]);
  const technologies = Array.from(
    new Set(weekReports.flatMap((r) => r.technologies)),
  );
  const tasks = Array.from(new Set(weekReports.flatMap((r) => r.tasks)));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Rapports hebdomadaires</h1>

      <div className="flex items-center justify-between rounded-xl border bg-card p-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOffset(offset - 1)}
          aria-label="Semaine précédente"
        >
          <ChevronLeft />
        </Button>
        <div className="text-center">
          <div className="font-display text-lg font-bold">
            Semaine du {fmtShort(from)} au {fmtShort(to)}
          </div>
          {weekNo !== undefined && weekNo > 0 && (
            <div className="text-sm text-muted-foreground">
              Semaine {weekNo} du stage
            </div>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOffset(offset + 1)}
          aria-label="Semaine suivante"
        >
          <ChevronRight />
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <ul className="space-y-2">
          {days.map((day) => {
            const report = byDate.get(iso(day));
            return (
              <li key={iso(day)} className="flex items-center gap-3">
                {report ? (
                  <Check className="h-5 w-5 text-success" />
                ) : (
                  <Circle className="h-5 w-5 text-muted-foreground/40" />
                )}
                <span className="w-36 capitalize">
                  {format(day, "EEEE d", { locale: fr })}
                </span>
                {report ? (
                  <Link
                    to="/reports/$id"
                    params={{ id: report.id }}
                    className="truncate text-sm text-muted-foreground hover:underline"
                  >
                    {report.keyUpdate || "Voir le rapport"}
                  </Link>
                ) : (
                  <Link
                    to="/reports/new"
                    search={{ date: iso(day) }}
                    className="text-sm text-accent hover:underline"
                  >
                    + Ajouter
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        <Button className="mt-5" disabled={!weekReports.length} asChild>
          <a
            href={apiWeeklyPdfUrl(from, to, weekNo)}
            target="_blank"
            rel="noreferrer"
          >
            <FileDown className="h-4 w-4" /> Générer le rapport hebdomadaire
          </a>
        </Button>
        {!weekReports.length && (
          <p className="mt-2 text-sm text-muted-foreground">
            Aucun rapport cette semaine.
          </p>
        )}
      </div>

      {weekReports.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          <Preview title="Travaux réalisés" items={tasks} />
          <Preview title="Technologies" items={technologies} />
          <Preview
            title="Difficultés"
            items={weekReports.map((r) => r.difficulties ?? "").filter(Boolean)}
          />
          <Preview
            title="Objectifs suivants"
            items={weekReports.map((r) => r.tomorrowPlan ?? "").filter(Boolean)}
          />
        </div>
      )}
    </div>
  );
}

function Preview({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="mb-2 font-bold">{title}</h3>
      {items.length ? (
        <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm italic text-muted-foreground">Non renseigné</p>
      )}
    </div>
  );
}

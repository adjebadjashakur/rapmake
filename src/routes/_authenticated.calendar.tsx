import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { fr } from "date-fns/locale";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { apiGetReports, apiDailyPdfUrl, type DailyReport } from "@/lib/api";
import { fmtLong, iso } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/Loader";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "Calendrier du stage — rapMake" },
      {
        name: "description",
        content: "Visualisez les journées renseignées de votre stage.",
      },
      { property: "og:title", content: "Calendrier du stage — rapMake" },
      {
        property: "og:description",
        content: "Visualisez les journées renseignées de votre stage.",
      },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    apiGetReports()
      .then(setReports)
      .catch((error) => console.error(error))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;

  const byDate = new Map(reports.map((r) => [r.reportDate, r]));
  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  const today = iso(new Date());
  const selectedReport = selected ? byDate.get(selected) : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Calendrier</h1>
      <div className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMonth(addMonths(month, -1))}
            aria-label="Mois précédent"
          >
            <ChevronLeft />
          </Button>
          <div className="font-display text-xl font-bold capitalize">
            {format(month, "MMMM yyyy", { locale: fr })}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMonth(addMonths(month, 1))}
            aria-label="Mois suivant"
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
          {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const key = iso(day);
            const hasReport = byDate.has(key);
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                className={`aspect-square rounded-lg border p-1.5 text-left text-sm transition-colors ${
                  !isSameMonth(day, month) ? "opacity-30" : ""
                } ${hasReport ? "border-success/40 bg-success/10" : "hover:bg-muted"} ${selected === key ? "ring-2 ring-accent" : ""} ${key === today ? "font-bold text-accent" : ""}`}
              >
                <div>{format(day, "d")}</div>
                {hasReport && (
                  <div className="mt-1 hidden text-[10px] text-success sm:block">
                    <span className="inline-flex items-center gap-1">
                      <Check className="inline h-3 w-3" /> Rapport
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="rounded-xl border bg-card p-5">
          <h3 className="text-lg font-bold capitalize">{fmtLong(selected)}</h3>
          {selectedReport ? (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedReport.keyUpdate ||
                  selectedReport.summary ||
                  "Rapport enregistré"}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild>
                  <Link to="/reports/$id" params={{ id: selectedReport.id }}>
                    Voir / modifier
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <a
                    href={apiDailyPdfUrl(selectedReport.id)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Télécharger PDF
                  </a>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                Aucun rapport pour cette journée.
              </p>
              <Button asChild className="mt-4">
                <Link to="/reports/new" search={{ date: selected }}>
                  Ajouter un rapport
                </Link>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, FileDown, PenLine } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

const TITLE = "rapMake — Vos rapports de stage, sans effort";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      {
        name: "description",
        content:
          "Notez votre journée de stage en quelques minutes et obtenez votre rapport hebdomadaire en PDF.",
      },
      { property: "og:title", content: TITLE },
      {
        property: "og:description",
        content:
          "Rapports journaliers, historique, calendrier et rapport hebdomadaire PDF.",
      },
    ],
  }),
  component: HomePage,
});

const features = [
  { icon: PenLine, text: "Notez vos activités du jour en quelques minutes." },
  { icon: CalendarDays, text: "Retrouvez chaque rapport grâce au calendrier." },
  { icon: FileDown, text: "Générez le rapport de la semaine en PDF." },
];

function Brand({ accent, className }: { accent: string; className: string }) {
  return (
    <div
      className={`flex items-center gap-3 font-display font-bold ${className}`}
    >
      <BrandMark className={`h-10 w-10 ${accent}`} />
      <span>
        rap<span className={accent}>Make</span>
      </span>
    </div>
  );
}

function HomePage() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between gap-12 bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <Brand accent="text-sidebar-primary" className="text-2xl" />

        <div className="max-w-lg">
          <p className="text-balance text-4xl font-bold leading-tight xl:text-5xl">
            Votre journal de stage,{" "}
            <span className="text-sidebar-primary">transformé en rapport.</span>
          </p>
          <ul className="mt-10 space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-sidebar-border">
                  <Icon
                    aria-hidden="true"
                    className="size-5 text-sidebar-primary"
                  />
                </span>
                <span className="text-sidebar-foreground/80">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm leading-relaxed text-sidebar-foreground/70">
          Made by ADJEBADJA Abdoul-Chakour
          <br />© 2026 Tous droits réservés.{" "}
          <span lang="en">All rights reserved.</span>
        </p>
      </aside>

      <main className="flex flex-col items-center p-6">
        <div className="my-auto w-full max-w-sm space-y-6 text-center">
          {/* Logo visible seulement quand le panneau de gauche est masqué */}
          <Brand
            accent="text-primary"
            className="justify-center text-3xl lg:hidden"
          />

          <div className="space-y-3">
            <h1 className="text-3xl font-bold">Bienvenue</h1>
            <p className="text-pretty leading-relaxed text-muted-foreground">
              Commencez à suivre votre stage dès maintenant. Aucune inscription
              requise.
            </p>
          </div>

          <Link
            to="/dashboard"
            className="group inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-lg font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:opacity-80"
          >
            Commencer
            <ArrowRight
              aria-hidden="true"
              className="size-5 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
            />
          </Link>
        </div>

        <p className="pt-8 text-center text-xs text-muted-foreground lg:hidden">
          Made by ADJEBADJA Abdoul-Chakour · © 2026
        </p>
      </main>
    </div>
  );
}

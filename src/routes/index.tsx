import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BrandMark } from "@/components/BrandMark";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "rapMake — Vos rapports de stage, sans effort" },
      {
        name: "description",
        content:
          "Notez votre journée de stage en quelques minutes et obtenez votre rapport hebdomadaire en PDF.",
      },
      {
        property: "og:title",
        content: "rapMake — Vos rapports de stage, sans effort",
      },
      {
        property: "og:description",
        content:
          "Rapports journaliers, historique, calendrier et rapport hebdomadaire PDF.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3 font-display text-2xl font-bold">
          <BrandMark className="h-10 w-10 text-sidebar-primary" />
          rap<span className="text-sidebar-primary">Make</span>
        </div>
        <div>
          <h1 className="text-5xl font-bold leading-tight">
            Votre journal de stage,
            <br />
            <span className="text-sidebar-primary">transformé en rapport.</span>
          </h1>
          <ul className="mt-10 space-y-4 text-sidebar-foreground/80">
            <li className="flex gap-3">
              Saisissez votre journée en quelques minutes
            </li>
            <li className="flex gap-3">Retrouvez tout dans votre calendrier</li>
            <li className="flex gap-3">
              Générez le rapport hebdomadaire PDF en un clic
            </li>
          </ul>
        </div>
        <p className="text-sm text-sidebar-foreground/50">
          Outil personnel du stagiaire — sans compte à créer
        </p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="flex items-center justify-center gap-3 font-display text-3xl font-bold">
            <BrandMark className="h-11 w-11 text-primary" />
            rap<span className="text-accent">Make</span>
          </div>
          <h2 className="text-3xl font-bold">Bienvenue</h2>
          <p className="text-muted-foreground">
            Commencez à suivre votre stage dès maintenant. Aucune inscription
            requise.
          </p>
          <button
            onClick={() => navigate({ to: "/dashboard" })}
            className="w-full inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-lg font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Commencer →
          </button>
        </div>
      </div>
    </div>
  );
}

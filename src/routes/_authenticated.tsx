import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  CalendarRange,
  CalendarDays,
  GraduationCap,
  Palette,
  Settings,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { apiGetProfile, type Profile } from "@/lib/api";
import { fullName } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";

export const Route = createFileRoute("/_authenticated")({
  component: Layout,
});

const NAV = [
  {
    to: "/dashboard",
    label: "Tableau de bord",
    short: "Tableau",
    icon: LayoutDashboard,
  },
  {
    to: "/reports",
    label: "Rapports journaliers",
    short: "Rapports",
    icon: FileText,
  },
  {
    to: "/weekly",
    label: "Rapports hebdo",
    short: "Hebdo",
    icon: CalendarRange,
  },
  { to: "/calendar", label: "Calendrier", short: "Agenda", icon: CalendarDays },
  {
    to: "/dossier",
    label: "Dossier de stage",
    short: "Dossier",
    icon: GraduationCap,
  },
  {
    to: "/config",
    label: "Configuration",
    short: "Config",
    icon: SlidersHorizontal,
  },
  {
    to: "/appearance",
    label: "Apparence des PDF",
    short: "PDF",
    icon: Palette,
  },
  { to: "/settings", label: "Paramètres", short: "Réglages", icon: Settings },
] as const;

function Layout() {
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    apiGetProfile()
      .then(setProfile)
      .catch((error) => console.error(error));
  }, []);

  return (
    <div className="flex min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Aller au contenu principal
      </a>
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-5 py-6 text-sidebar-foreground md:flex">
        <Link to="/dashboard" className="mb-10 flex items-center gap-3 px-2">
          <BrandMark className="h-10 w-10 text-sidebar-primary" />
          <span className="font-display text-2xl font-bold tracking-tight">
            rap<span className="text-sidebar-primary">Make</span>
          </span>
        </Link>
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/40">
          Espace de travail
        </p>
        <Button
          asChild
          className="mb-8 h-11 rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-md shadow-black/10 hover:bg-sidebar-primary/90"
        >
          <Link to="/reports/new">
            <Plus className="h-4 w-4" /> Nouveau rapport
          </Link>
        </Button>
        <nav className="flex-1 space-y-1.5">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-medium text-sidebar-foreground/65 transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{
                className:
                  "bg-sidebar-accent !text-sidebar-accent-foreground font-bold shadow-inner shadow-black/5",
              }}
            >
              <item.icon className="h-4 w-4" /> {item.label}
            </Link>
          ))}
        </nav>
        <div className="mb-3 mt-3 flex items-center justify-between border-t border-sidebar-border px-2 pt-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-foreground/40">
            Apparence
          </span>
          <ThemeToggle className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-sidebar-border bg-sidebar-accent/60 p-3 text-sm">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sidebar-primary/15 text-sm font-bold text-sidebar-primary">
            {(profile?.firstName?.[0] || "S").toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold">
              {fullName(profile) || "Stagiaire"}
            </div>
            <div className="truncate text-xs text-sidebar-foreground/45">
              {profile?.email || "Aucun email"}
            </div>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur-xl md:hidden">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 font-display text-xl font-bold"
          >
            <BrandMark className="h-8 w-8 text-primary" />
            rap<span className="text-primary">Make</span>
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button asChild size="sm">
              <Link to="/reports/new">
                <Plus /> Nouveau rapport
              </Link>
            </Button>
          </div>
        </header>
        <nav
          aria-label="Navigation principale"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-8 border-t bg-card/95 px-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-2 shadow-[0_-8px_30px_-20px_rgba(15,23,42,0.3)] backdrop-blur-xl md:hidden"
        >
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-0 py-1.5 text-[8px] font-semibold text-muted-foreground"
              activeProps={{
                className: "!text-primary",
              }}
            >
              <item.icon className="h-4 w-4" />{" "}
              <span className="w-full truncate text-center">{item.short}</span>
            </Link>
          ))}
        </nav>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 outline-none sm:px-6 md:px-10 md:py-10"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Briefcase,
  CalendarRange,
  FilePlus2,
  FlaskConical,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Activity,
  FileBarChart,
  ScrollText,
  Newspaper,
  PauseCircle,
  PiggyBank,
  Scale,
  Users,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DEMO_PERSONAS, signIn, signOut, useSession } from "@/data/session";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/overview", label: "Overview", icon: BarChart3 },
  { to: "/capacity", label: "Capacity", icon: CalendarRange },
  { to: "/demand", label: "Demand vs Supply", icon: Scale },
  { to: "/bench", label: "Bench", icon: Users },
  { to: "/approvals", label: "Approvals", icon: Inbox },
  { to: "/request", label: "Request", icon: FilePlus2 },
  { to: "/shortlists", label: "Shortlists", icon: ListChecks },
  { to: "/holds", label: "Holds", icon: PauseCircle },
  { to: "/engagement", label: "My Engagement", icon: Briefcase },
  { to: "/scenarios", label: "Scenarios", icon: FlaskConical },
  { to: "/digest", label: "Digest", icon: Newspaper },
  { to: "/economics", label: "Economics", icon: PiggyBank },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/audit", label: "Audit Log", icon: ScrollText },
  { to: "/agent-activity", label: "Agent Activity", icon: Activity },
] as const;

export function AppShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const session = useSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!session && !window.localStorage.getItem("atlas-session")) {
      void navigate({ to: "/" });
    }
  }, [session, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] items-center gap-6 px-6 py-3">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <span className="size-3 rounded-full bg-primary" />
            <span className="text-base font-semibold tracking-tight">Atlas Resourcing</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {NAV.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                  )}
                >
                  <item.icon className="size-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Badge variant="secondary" className="hidden font-normal sm:inline-flex">
              {session ? `${session.role} · ${session.context}` : "Practice Manager · Singapore"}
            </Badge>
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  aria-label="Account menu"
                >
                  {session?.initials ?? "··"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-medium">{session?.name ?? "Signed out"}</span>
                  <span className="block text-xs text-muted-foreground">
                    {session ? session.email : "No active session"}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  Switch demo persona
                </DropdownMenuLabel>
                {DEMO_PERSONAS.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => {
                      signIn(p.id);
                      void navigate({ to: "/dashboard" });
                    }}
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                      {p.initials}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{p.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.role}, {p.context}
                      </span>
                    </span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    signOut();
                    void navigate({ to: "/" });
                  }}
                >
                  <LogOut className="size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </main>
    </div>
  );
}

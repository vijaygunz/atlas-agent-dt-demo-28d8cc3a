import { startTransition } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Settings2,
  Activity,
  ArrowRightLeft,
  BarChart3,
  ShieldAlert,
  HeartPulse,
  CheckSquare,
  Bell,
  Briefcase,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  FileBarChart,
  FilePlus2,
  FlaskConical,
  Inbox,
  Info,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Newspaper,
  PauseCircle,
  PiggyBank,
  Play,
  Scale,
  ScrollText,
  UserRound,
  Users,
  Search,
} from "lucide-react";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";

import { DataBoundary } from "@/components/layout/data-boundary";
import { NotificationCentre } from "@/components/collab/notification-centre";
import { DemoMode } from "@/components/layout/demo-mode";
import { OpenAsks } from "@/components/collab/open-asks";
import { AskAtlas } from "@/components/layout/ask-atlas";
import { SeaAskAtlas } from '@/components/sea/ask-atlas';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getInboxItems, useInboxVersion } from "@/data/inbox-store";
import { getPersona, getVisiblePersonas, signIn, signOut, hasBothWorkspaces, switchSignedInWorkspace, landingForProfile, useSession } from "@/data/session";
import { WorkspaceSwitch } from '@/components/workspace-switch';
import { getActiveRegion } from '@/config/regions';
import { startDemoTour } from "@/lib/demo-tour";
import { cn } from "@/lib/utils";
import { ViewingSwitcher } from '@/components/rm/viewing-switcher';
import { GlobalFilterBar } from '@/components/rm/global-filter-bar';
import { WorkforceControls } from '@/components/rm/workforce-controls';
import { workforceSettings } from '@/data/workforce-settings';
import { RmReportNavigation } from '@/components/rm/report-navigation';
import { LanguageSettings } from '@/components/language-settings';
import { DensitySettings, usePresentationPreference } from './presentation-settings';
import { CommercialSearch } from './commercial-search';
import {SeaHelp} from '@/components/sea/walkthrough';
import {SeaDemoMode} from '@/components/sea/data-size';
import {HelpMenu} from './help-menu';
import {ScenarioResult} from './scenario-result';
import { SeaFilterBar } from '@/components/sea/filter-bar';
import { SeaGlobalSearch } from '@/components/sea/global-search';
import { SEA_PAGES } from '@/data/sea-workspace';

import {canAccessAdmin,usePolicyVersion} from '@/data/admin-policy';
import {useRmViewing} from '@/data/rm-viewing';
import {calendarSettings,holidayStore} from '@/data/admin-calendar';
type NavItem = { to: string; label: string; icon: ComponentType<{ className?: string }> };
function RmSubscriptions(){useRmViewing();return null;}

const PRACTICE_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/overview", label: "Overview", icon: BarChart3 },
  { to: "/capacity", label: "Capacity", icon: CalendarRange },
  { to: "/demand", label: "Demand vs Supply", icon: Scale },
  { to: "/pipeline", label: "Pipeline", icon: Briefcase },
  { to: "/margin", label: "Margin vs Target", icon: PiggyBank },
  { to: "/role-fill", label: "Role Fill", icon: Users },
  { to: "/bench", label: "Bench", icon: Users },
  { to: "/approvals", label: "Approvals", icon: Inbox },
  { to: "/scenarios", label: "Scenarios", icon: FlaskConical },
  { to: "/digest", label: "Digest", icon: Newspaper },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/audit", label: "Audit Log", icon: ScrollText },
];

const PROJECT_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/engagement", label: "My Engagement", icon: Briefcase },
  { to: "/request", label: "Request Resources", icon: FilePlus2 },
  { to: "/pipeline", label: "Pipeline", icon: BarChart3 },
  { to: "/role-fill", label: "Role Fill", icon: Users },
  { to: "/shortlists", label: "Shortlists", icon: ListChecks },
  { to: "/holds", label: "Holds", icon: PauseCircle },
  { to: "/economics", label: "Economics", icon: PiggyBank },
  { to: "/handover", label: "Handover", icon: ArrowRightLeft },
  { to: "/agent-activity", label: "Agent Activity", icon: Activity },
  { to: "/reports", label: "Reports", icon: FileBarChart },
];

const REGIONAL_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/audit", label: "Audit Log", icon: ScrollText },
];

const RESOURCE_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/bench", label: "Bench", icon: Users },
  { to: "/demand", label: "Demand vs Supply", icon: Scale },
  { to: "/capacity", label: "Capacity", icon: BarChart3 },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/scheduling", label: "Scheduling", icon: CalendarRange },
  { to: "/assignments", label: "Assignments", icon: ListChecks },
  { to: "/pipeline", label: "Pipeline", icon: Briefcase },
  { to: "/role-fill", label: "Role Fill", icon: Users },
  { to: "/requests", label: "Requests", icon: Inbox },
  { to: "/alerts", label: "Alerts", icon: Bell },
  { to: "/master-schedule", label: "Master Schedule", icon: ArrowRightLeft },
  { to: "/reports", label: "Reports", icon: FileBarChart },
];

const ENGAGEMENT_MANAGER_NAV: NavItem[] = [
  { to: "/dashboard", label: "Portfolio", icon: LayoutDashboard },
  { to: "/portfolio-demand", label: "Demand", icon: BarChart3 },
  { to: "/staffing-risks", label: "Staffing Risks", icon: ShieldAlert },
  { to: "/engagement-health", label: "Engagement Health", icon: HeartPulse },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/approvals", label: "Approvals", icon: CheckSquare },
  { to: "/reports", label: "Reports", icon: FileBarChart },
];

const COACH_NAV: NavItem[] = [
  { to: "/dashboard", label: "My Coachees", icon: LayoutDashboard },
  { to: "/development", label: "Development", icon: ListChecks },
  { to: "/opportunities", label: "Opportunities", icon: BarChart3 },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/conversations", label: "Conversations", icon: Inbox },
];

const PURSUIT_NAV: NavItem[] = [
  { to: "/dashboard", label: "Pursuits", icon: LayoutDashboard },
  { to: "/capability-query", label: "Capability Query", icon: BarChart3 },
  { to: "/pursuit-team", label: "Pursuit Team", icon: UserRound },
  { to: "/response-packs", label: "Response Packs", icon: FileBarChart },
  { to: "/talent-search", label: "Talent Search", icon: Search },
];

const PRACTITIONER_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/talent-search", label: "Talent Search", icon: Search },
  { to: "/my-schedule", label: "My Schedule", icon: CalendarRange },
  { to: "/my-skills", label: "My Skills", icon: ListChecks },
  { to: "/my-profile", label: "My Profile", icon: UserRound },
  { to: "/my-requests", label: "My Requests", icon: Inbox },
  { to: "/open-roles", label: "Open Roles", icon: Briefcase },
];

const COLLAPSE_KEY = "atlas-sidebar-collapsed";
const PARTNER_NAV: NavItem[] = [
 {to:'/dashboard',label:'My Pods',icon:Users},
 {to:'/partner/bench',label:'Bench in my Offering',icon:Users},
 {to:'/partner/pursuits',label:'Pursuits',icon:Briefcase},
 {to:'/approvals',label:'Approvals',icon:CheckSquare},
 {to:'/talent-search',label:'Talent Search',icon:Search},
 {to:'/partner/reports',label:'Reports',icon:FileBarChart},
];

function NavList({
  items,
  pathname,
  collapsed,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1 px-2 py-3">
      {items.map((item) => {
        const active = pathname === item.to;
        const link = (
          <Link
            key={item.to}
            to={item.to}
            aria-label={item.label}
            aria-current={active?"page":undefined}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors",
              collapsed && "justify-center px-0",
              active
                ? "border-primary bg-secondary text-foreground"
                : "border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
            )}
          >
            <item.icon className={cn("size-4 shrink-0", active && "text-primary")} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
        if (!collapsed) return link;
        return (
          <Tooltip key={item.to}>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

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
  const seaPath = pathname.startsWith('/sea/');
  const session = useSession();
  const navigate = useNavigate();
  const inboxVersion = useInboxVersion();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [density, setDensity] = usePresentationPreference<'compact' | 'comfortable'>('density', 'compact');

  useEffect(() => {
    const saved = window.localStorage.getItem(COLLAPSE_KEY);
    setCollapsed(saved === null ? window.innerWidth < 1440 : saved === '1');
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (session?.profileId?.startsWith('sea-') && !seaPath) {
      void navigate({to:landingForProfile(session.profileId),replace:true});
      return;
    }
    if (!session && !window.localStorage.getItem("atlas-session")) {
      void navigate({ to: "/" });
    }
  }, [session, navigate, seaPath]);

  workforceSettings.useVersion();
  usePolicyVersion(); calendarSettings.useVersion(); holidayStore.useVersion();
  const baseItems =
    session?.id === "partner" ? PARTNER_NAV : session?.id === "project-manager"
      ? PROJECT_NAV
      : session?.id === "regional-managing-partner"
        ? REGIONAL_NAV
        : session?.id === "resource-manager"
          ? RESOURCE_NAV
          : session?.id === "practitioner"
            ? PRACTITIONER_NAV
            : session?.id === "engagement-manager"
              ? ENGAGEMENT_MANAGER_NAV
              : session?.id === "coach"
                ? COACH_NAV
                : session?.id === "pursuit-lead"
                  ? PURSUIT_NAV
                  : PRACTICE_NAV;
  const seaIcons=[LayoutDashboard,BarChart3,CalendarRange,Users,Briefcase,Search,PiggyBank,FileBarChart,ScrollText,Settings2];
  const items=seaPath?SEA_PAGES.filter(p=>!('role' in p)||p.role===session?.profileId).map(p=>({to:`/sea/${p.slug}`,label:p.label,icon:seaIcons[SEA_PAGES.indexOf(p)]??LayoutDashboard})):(canAccessAdmin()?[...baseItems,{to:"/admin",label:"Admin",icon:Settings2}]:baseItems);
  const pending = (() => {
    void inboxVersion;
    return seaPath?0:getInboxItems().filter((i) => i.status === "pending").length;
  })();

  function toggleCollapsed() {
    setCollapsed((c) => {
      window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  }

  function switchPersona(id: string) {
    // Session must change first (route guards read it); the transition lets React drop the old screen instead of re-rendering it eagerly.
    startTransition(() => { signIn(id); void navigate({ to: landingForProfile(id) }); });
  }

  const brand = (
    <Link to={seaPath?'/sea/dashboard':'/dashboard'} className="flex items-center gap-2.5">
      <span className="size-3 rounded-full bg-primary" />
      <span className="text-base font-semibold tracking-tight">Atlas Resourcing</span>
    </Link>
  );

  return (
    <TooltipProvider delayDuration={200}>
    <div className="app-layout min-h-dvh bg-background" data-density={density} data-workspace={seaPath?'SEA':'AP'}>
      {!seaPath&&<RmSubscriptions/>}
      <div className="flex">
        {/* Docked sidebar ≥900px */}
        <aside
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 min-[900px]:flex print:hidden",
            collapsed ? "w-16" : "w-60",
          )}
        >
          <div
            className={cn(
              "flex h-14 items-center border-b border-border px-4",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? <span className="size-3 rounded-full bg-primary" /> : brand}
          </div>
          <div className="flex-1 overflow-y-auto">
            <NavList items={items} pathname={pathname} collapsed={collapsed} />
          </div>
          <div className="border-t border-border p-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleCollapsed}
              className={cn("w-full justify-start gap-2", collapsed && "justify-center px-0")}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
              {!collapsed && <span className="text-xs font-normal">Collapse</span>}
            </Button>
          </div>
        </aside>

        {/* Mobile drawer */}
        <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
          <SheetContent side="left" className="w-64 p-0">
            <SheetHeader className="border-b border-border">
              <SheetTitle>{brand}</SheetTitle>
            </SheetHeader>
            <div className="overflow-y-auto">
              <NavList
                items={items}
                pathname={pathname}
                collapsed={false}
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur print:hidden">
            <div className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-1 sm:flex sm:px-4">
              <Button
                variant="ghost"
                size="icon"
                className="min-[900px]:hidden"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="size-4" />
              </Button>
              <span className="hidden min-w-0 truncate sm:block min-[900px]:hidden">{brand}</span>

              <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
                {seaPath&&<Badge className="hidden bg-workspace text-workspace-foreground sm:inline-flex">SEA workspace</Badge>}
                {seaPath?<SeaGlobalSearch/>:<CommercialSearch />}
                {seaPath&&<SeaAskAtlas/>}
                {seaPath?<SeaHelp/>:<HelpMenu />}
                {hasBothWorkspaces(session)&&<WorkspaceSwitch compact value={getActiveRegion()} onChange={region=>{if(switchSignedInWorkspace(region)){const viewer=getPersona();void navigate({to:landingForProfile(viewer?.profileId??viewer?.id??'regional-managing-partner')});}}}/>}
                <Select value={session?.profileId??session?.id ?? "practice-manager"} onValueChange={switchPersona}>
                  <SelectTrigger
                    data-tour="persona-switcher"
                    className="hidden h-9 w-[190px] text-xs min-[900px]:flex"
                    aria-label="Persona switcher"
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent align="end">
                    {getVisiblePersonas().map((p) => (
                      <SelectItem key={p.profileId??p.id} value={p.profileId??p.id} className="text-xs">
                        {p.role} · {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {getActiveRegion()==='AP'&&<Button
                  size="sm"
                  onClick={() => startDemoTour((opts) => navigate({ to: opts.to }))}
                  className="shrink-0 rounded-full px-2.5 text-xs font-semibold sm:px-4"
                  aria-label="Start demo tour"
                >
                  <Play className="size-3.5" />
                  <span className="hidden min-[900px]:inline">Start Demo Tour</span>
                </Button>}

                {!seaPath&&<Tooltip>
                  <TooltipTrigger asChild>
                    <Link
                      to="/definitions"
                      className={cn(
                        "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
                        pathname === "/definitions" && "bg-secondary text-foreground",
                      )}
                      aria-label="Definitions"
                    >
                      <Info className="size-4" />
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent side="bottom"><div className="space-y-2"><p>Definitions</p><Link to="/how-atlas-works" className="underline">How Atlas works</Link></div></TooltipContent>
                </Tooltip>}

                {session && getActiveRegion()==='AP' && <DemoMode />}
                {session && getActiveRegion()==='SEA' && <SeaDemoMode />}

                {session && <NotificationCentre personaId={session.id} pendingApprovals={session.id === "practitioner" ? 0 : pending} />}

                {!seaPath&&<WorkforceControls />}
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
                    <LanguageSettings userId={session?.profileId??session?.id ?? 'first-run'} />
                    <DensitySettings value={density} onChange={setDensity} />
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                      Switch demo persona
                    </DropdownMenuLabel>
                    {getVisiblePersonas().map((p) => (
                      <DropdownMenuItem key={p.profileId??p.id} onSelect={() => switchPersona(p.profileId??p.id)}>
                        <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                          {p.initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm">{p.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {p.role}{p.context ? `, ${p.context}` : ""}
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
            {seaPath&&<SeaFilterBar/>}
          </header>

          <main className="app-main mx-auto max-w-[1800px] px-3 py-3 sm:px-4">
            {!seaPath&&<div className={cn('page-header mb-3 min-w-0', session?.id === 'resource-manager' && 'sticky top-12 z-20 border-b border-border bg-background/95 pb-1 backdrop-blur')}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <div className="min-w-0"><h1 className="text-xl font-semibold">{title}</h1><p className="page-purpose text-xs text-muted-foreground">{description}</p></div>
                {!seaPath&&session?.id === 'resource-manager' && <ViewingSwitcher compact />}
              </div>
              {!seaPath&&session?.id === 'resource-manager' && !pathname.startsWith('/admin') && <GlobalFilterBar />}
              {!seaPath&&session?.id === 'resource-manager' && !pathname.startsWith('/admin') && <RmReportNavigation />}
            </div>}
            {pathname === "/dashboard" && <OpenAsks />}
            {seaPath?children:<DataBoundary><ScenarioResult/>{children}</DataBoundary>}
          </main>
        </div>
      </div>

      {!seaPath&&<AskAtlas />}
    </div>
    </TooltipProvider>
  );
}

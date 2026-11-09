import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getVisiblePersonas, signIn, switchRegion, rememberedWorkspace, landingForProfile } from "@/data/session";
import { getActiveRegion, type Region } from '@/config/regions';
import { WorkspaceSwitch } from '@/components/workspace-switch';
import { LanguageSettings } from '@/components/language-settings';
import { prepareSignInLanguage, applyUserLanguage } from '@/locales/preferences';

export const Route = createFileRoute("/")({
  component: LoginPage,
  head: () => ({
    meta: [
      { title: "Sign in · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Sign in to Atlas Resourcing, the agentic resource-scheduling prototype for the Deloitte Asia Pacific practice.",
      },
      { property: "og:title", content: "Sign in · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Agentic resourcing for Deloitte Asia Pacific — demo sign-in.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [region,setRegion]=useState<Region>('AP');
  const profiles=getVisiblePersonas(region);
  useEffect(()=>{const saved=rememberedWorkspace();setRegion(saved);switchRegion(saved);},[]);
  function chooseWorkspace(next:Region){setRegion(next);switchRegion(next);}

  function enter(id: string) {
    if (pending) return;
    setPending(id);
    window.setTimeout(() => {
      prepareSignInLanguage(id);
      if(getActiveRegion()!==region)switchRegion(region);
      signIn(id);
      void applyUserLanguage(id);
      void navigate({ to: landingForProfile(id) });
    }, 700);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    // Mock sign-in: if the typed address looks like one of the demo profiles,
    // land on that persona, otherwise default to the Offering Lead.
    const typed = email.trim().toLowerCase();
    const local = typed.split("@")[0] ?? "";
    const match = profiles.find(
      (p) => p.email.toLowerCase() === typed || (local.length > 2 && p.email.toLowerCase().startsWith(`${local}@`)),
    );
    enter(match?.profileId ?? match?.id ?? (region==='SEA'?'sea-scheduler':'practice-manager'));
  }


  return (
    <div data-workspace={region} className="workspace-login flex min-h-screen flex-col lg:flex-row">
      {/* Brand panel */}
      <div className="relative flex min-h-[38vh] flex-1 items-center overflow-hidden bg-brand-panel px-8 py-14 lg:min-h-screen lg:px-16">
        <div className="atlas-aurora pointer-events-none absolute inset-0" />
        <div className="atlas-dots pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative z-10 max-w-lg">
          <div className="flex items-center gap-3">
            <span className="size-3.5 rounded-full bg-workspace" />
            <span className="text-2xl font-semibold text-brand-ink">
              Atlas Resourcing
            </span>
          </div>
          <p className="mt-6 text-lg leading-relaxed text-brand-muted">
            {region==='AP'?'Agentic resourcing for Deloitte Asia Pacific':'Central scheduling for Deloitte SEA'}
          </p>
          <p className="mt-10 max-w-md text-sm leading-relaxed text-brand-muted">
            Capacity, demand, bench and approvals in one place — with agents that propose, never
            decide. Prototype environment with fictional data.
          </p>
        </div>
      </div>

      {/* Sign-in panel */}
      <div className="flex flex-1 items-center justify-center bg-background px-6 py-12 lg:px-16">
        <div className="w-full max-w-sm">
          <div className="mb-6 space-y-3"><h2 className="text-sm font-semibold">Choose your workspace</h2><WorkspaceSwitch value={region} onChange={chooseWorkspace} disabled={pending!==null}/></div>
          <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your practice credentials or pick a demo profile.
          </p>

          <div className="mt-5 space-y-3"><LanguageSettings /></div>
          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="name@deloitte.com.sg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={!email.trim() || !password.trim() || pending !== null}
            >
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="my-8 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Demo access
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <div className="space-y-3" data-tour="persona-cards">
            {profiles.map((p) => (
              <Button
                variant="outline"
                key={p.profileId??p.id}
                type="button"
                {...(p.id === "regional-managing-partner" ? { "data-tour": "regional-persona-card" } : {})}
                onClick={() => enter(p.profileId??p.id)}
                disabled={pending !== null}
                className="flex h-auto w-full items-center justify-start gap-3 rounded-lg border border-border bg-card p-3 text-left shadow-[var(--shadow-card)] transition-colors hover:border-primary/60 hover:bg-secondary/50 disabled:opacity-60"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-workspace text-sm font-semibold text-workspace-foreground">
                  {p.initials}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.role}{p.context ? `, ${p.context}` : ""}
                  </span>
                  {p.profileId&&<span className="mt-1 block whitespace-normal text-xs font-normal text-muted-foreground">{p.profileId==='sea-scheduler'?'Dashboard, alerts and booking schedules':p.profileId==='sea-rm-lead'?'SEA workforce and capacity overview':'SEA calendars, settings and permissions'}</span>}
                </span>
                {pending === (p.profileId??p.id) ? (
                  <Loader2 className="ml-auto size-4 animate-spin text-muted-foreground" />
                ) : null}
              </Button>
            ))}
          </div>

          <p className="mt-8 text-xs text-muted-foreground">
            Prototype only — no real authentication, all data is fictional.
          </p>
        </div>
      </div>
    </div>
  );
}

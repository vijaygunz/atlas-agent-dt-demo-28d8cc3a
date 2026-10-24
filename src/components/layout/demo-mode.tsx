import { Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Circle, PlayCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { drilldowns } from "@/data/capability-query";
import { getRecommendations, getNote, useCoachVersion } from "@/data/coach";
import { DEMO_PURSUIT_ID, DEMO_STEPS, demoModeStore, demoWon, isDemoMode, resetToDemoStart } from "@/data/demo-path";
import { packStore } from "@/data/response-packs";
import { stageOverrides } from "@/data/pursuit-holds";
import { signIn, type PersonaId } from "@/data/session";
import { cn } from "@/lib/utils";

function stepDone(i: number): boolean {
  const packs = packStore.all().filter((p) => p.pursuitId === DEMO_PURSUIT_ID);
  switch (i) {
    case 0: return packs.some((p) => p.sentForValidation);
    case 1: return packs.some((p) => p.sections.some((s) => s.decision === "confirm-with-change")) && drilldowns.all().some((d) => d.pursuitId === DEMO_PURSUIT_ID && d.status === "approved");
    case 2: case 3: return demoWon();
    case 4: { const r = getRecommendations().find((x) => x.client === "Logistics K"); return !!r && !!getNote(r.practitionerId); }
    default: return stepDone(4);
  }
}

export function DemoMode() {
  demoModeStore.useVersion();
  packStore.useVersion();
  drilldowns.useVersion();
  stageOverrides.useVersion();
  useCoachVersion();
  const navigate = useNavigate();
  const on = isDemoMode();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant={on ? "default" : "outline"} size="sm" className="gap-1.5">
          <PlayCircle className="size-4" /><span className="hidden md:inline">Demo mode</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Demo mode</p>
            <p className="text-xs text-muted-foreground">Turning it on resets demo data to the 7-minute starting point.</p>
          </div>
          <Switch
            checked={on}
            onCheckedChange={(v) => {
              if (v && !window.confirm("Reset demo data to the starting state?")) return;
              if (v) resetToDemoStart(true);
              else demoModeStore.set([]);
            }}
            aria-label="Demo mode"
          />
        </div>
        {on ? (
          <>
            <ol className="space-y-2">
              {DEMO_STEPS.map((s, i) => {
                const done = stepDone(i);
                return (
                  <li key={i} className="flex gap-2 text-sm">
                    {done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <button
                      className={cn("text-left hover:underline", done && "text-muted-foreground")}
                      onClick={() => { signIn(s.persona as PersonaId); void navigate({ to: s.to }); }}
                    >
                      {i + 1}. {s.title}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="flex justify-between">
              <Button size="sm" variant="ghost" onClick={() => window.confirm("Reset demo data?") && resetToDemoStart(true)}>Restart from the beginning</Button>
              <Button size="sm" variant="link" asChild><Link to="/reports">Reports</Link></Button>
            </div>
            <p className="text-xs text-muted-foreground">Click a step to switch persona and open the page. You do every action yourself.</p>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

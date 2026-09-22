import { Pause, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  atlasAgents,
  getAtlasWalkthroughs,
  orchestratorAgent,
  type AtlasAgentId,
} from "@/data/how-atlas-works";
import { cn } from "@/lib/utils";

type Point = { x: number; y: number };

const DESKTOP_POINTS: Record<AtlasAgentId, Point> = {
  orchestrator: { x: 500, y: 350 },
  demand: { x: 150, y: 105 },
  supply: { x: 385, y: 78 },
  match: { x: 660, y: 92 },
  conflict: { x: 850, y: 230 },
  commercial: { x: 850, y: 500 },
  negotiation: { x: 650, y: 610 },
  notification: { x: 360, y: 615 },
  forecast: { x: 145, y: 500 },
};

const MOBILE_POINTS: Record<AtlasAgentId, Point> = {
  orchestrator: { x: 300, y: 450 },
  demand: { x: 135, y: 85 },
  supply: { x: 465, y: 85 },
  match: { x: 135, y: 265 },
  conflict: { x: 465, y: 265 },
  commercial: { x: 135, y: 635 },
  negotiation: { x: 465, y: 635 },
  notification: { x: 135, y: 815 },
  forecast: { x: 465, y: 815 },
};

const STEP_MS = 2800;

function pathBetween(from: Point, to: Point): string {
  const bendX = from.x + (to.x - from.x) * 0.52;
  return `M ${from.x} ${from.y} C ${bendX} ${from.y}, ${bendX} ${to.y}, ${to.x} ${to.y}`;
}

function AgentNode({
  agent,
  point,
  canvasWidth,
  canvasHeight,
  active,
  center,
}: {
  agent: (typeof atlasAgents)[number] | typeof orchestratorAgent;
  point: Point;
  canvasWidth: number;
  canvasHeight: number;
  active: boolean;
  center?: boolean;
}) {
  return (
    <div
      data-agent-node={agent.id}
      className={cn(
        "absolute z-10 -translate-x-1/2 -translate-y-1/2 border bg-card px-2.5 py-2 text-center shadow-sm transition-[border-color,box-shadow,transform] duration-300 sm:px-3 sm:py-2.5",
        center ? "w-[29%] border-foreground bg-foreground text-background sm:w-[22%]" : "w-[29%] sm:w-[22%]",
        active && !center && "border-primary shadow-[0_0_0_3px_color-mix(in_oklch,var(--color-primary)_22%,transparent)]",
        active && center && "shadow-[0_0_0_4px_color-mix(in_oklch,var(--color-primary)_45%,transparent)]",
      )}
      style={{ left: `${(point.x / canvasWidth) * 100}%`, top: `${(point.y / canvasHeight) * 100}%` }}
    >
      <p className="text-[10px] font-semibold leading-tight sm:text-xs">{agent.label}</p>
      <p className={cn("mt-1 text-[9px] leading-snug sm:text-[11px]", center ? "text-background/70" : "text-muted-foreground")}>
        {agent.description}
      </p>
    </div>
  );
}

function ArchitectureCanvas({ activeNode, previousNode, animationKey, paused, speed, reducedMotion }: {
  activeNode: AtlasAgentId | undefined;
  previousNode: AtlasAgentId | undefined;
  animationKey: number;
  paused: boolean;
  speed: number;
  reducedMotion: boolean;
}) {
  const svgDesktop = useRef<SVGSVGElement>(null);
  const svgMobile = useRef<SVGSVGElement>(null);

  useEffect(() => {
    for (const svg of [svgDesktop.current, svgMobile.current]) {
      if (!svg) continue;
      if (paused) svg.pauseAnimations();
      else svg.unpauseAnimations();
    }
  }, [paused]);

  function canvas(points: Record<AtlasAgentId, Point>, mobile: boolean, ref: typeof svgDesktop) {
    const width = mobile ? 600 : 1000;
    const height = mobile ? 900 : 700;
    const from = previousNode === "negotiation" && activeNode === "notification"
      ? points.negotiation
      : points.orchestrator;
    const travelPath = activeNode ? pathBetween(from, points[activeNode]) : "";

    return (
      <div className={cn("relative overflow-hidden border border-border bg-secondary/20", mobile ? "h-[720px] sm:hidden" : "hidden aspect-[10/7] sm:block")}>
        <svg ref={ref} viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full" aria-hidden="true">
          {atlasAgents.map((agent) => (
            <path
              key={agent.id}
              d={pathBetween(points.orchestrator, points[agent.id])}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={cn("text-border", activeNode === agent.id && "text-primary")}
            />
          ))}
          <path d={pathBetween(points.negotiation, points.notification)} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="7 7" className="text-border" />
          {activeNode ? (
            reducedMotion ? (
              <circle cx={points[activeNode].x} cy={points[activeNode].y} r={mobile ? 9 : 8} className="fill-primary stroke-background" strokeWidth="4" />
            ) : (
              <g key={`${animationKey}-${speed}-${mobile ? "m" : "d"}`}>
                <circle r={mobile ? 9 : 8} className="fill-primary stroke-background" strokeWidth="4">
                  <animateMotion dur={`${STEP_MS / speed / 1000}s`} path={travelPath} fill="freeze" />
                </circle>
              </g>
            )
          ) : null}
        </svg>
        <div className="absolute inset-0">
          <AgentNode agent={orchestratorAgent} point={points.orchestrator} canvasWidth={width} canvasHeight={height} active={Boolean(activeNode)} center />
          {atlasAgents.map((agent) => (
            <AgentNode key={agent.id} agent={agent} point={points[agent.id]} canvasWidth={width} canvasHeight={height} active={activeNode === agent.id} />
          ))}
        </div>
      </div>
    );
  }

  return <>{canvas(DESKTOP_POINTS, false, svgDesktop)}{canvas(MOBILE_POINTS, true, svgMobile)}</>;
}

export function AgentArchitecture() {
  const scenarios = useMemo(() => getAtlasWalkthroughs(), []);
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? "");
  const [stepIndex, setStepIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [animationKey, setAnimationKey] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const scenario = scenarios.find((item) => item.id === scenarioId) ?? scenarios[0];
  const step = stepIndex >= 0 ? scenario?.steps[stepIndex] : undefined;
  const previousNode = stepIndex > 0 ? scenario?.steps[stepIndex - 1]?.node : undefined;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!playing || !scenario) return;
    const timer = window.setTimeout(() => {
      if (stepIndex >= scenario.steps.length - 1) {
        setPlaying(false);
        return;
      }
      setStepIndex((current) => current + 1);
      setAnimationKey((current) => current + 1);
    }, STEP_MS / speed);
    return () => window.clearTimeout(timer);
  }, [playing, scenario, speed, stepIndex]);

  function play() {
    if (!scenario) return;
    if (stepIndex < 0 || stepIndex >= scenario.steps.length - 1) setStepIndex(0);
    setAnimationKey((current) => current + 1);
    setPlaying(true);
  }

  function reset() {
    setPlaying(false);
    setStepIndex(-1);
    setAnimationKey((current) => current + 1);
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-end">
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="atlas-example">Play a real example</label>
          <Select value={scenarioId} onValueChange={(value) => { setScenarioId(value); reset(); }}>
            <SelectTrigger id="atlas-example" className="w-full sm:max-w-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{scenarios.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <Button size="sm" onClick={play} disabled={playing}><Play className="size-4" />Play</Button>
          <Button size="sm" variant="outline" onClick={() => setPlaying(false)} disabled={!playing}><Pause className="size-4" />Pause</Button>
          <Button size="sm" variant="outline" onClick={reset} disabled={stepIndex < 0}><RotateCcw className="size-4" />Reset</Button>
          <div className="flex rounded-md border border-border p-0.5" aria-label="Playback speed">
            {[1, 2].map((value) => <Button key={value} size="sm" variant={speed === value ? "secondary" : "ghost"} className="h-7 px-2 text-xs" onClick={() => setSpeed(value)}>{value}×</Button>)}
          </div>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <ArchitectureCanvas activeNode={step?.node} previousNode={previousNode} animationKey={animationKey} paused={!playing} speed={speed} reducedMotion={reducedMotion} />
        <aside className="min-h-40 border border-border bg-card p-4 shadow-[var(--shadow-card)]" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Narration</p>
            {scenario ? <Badge variant="outline">{stepIndex < 0 ? "Ready" : `${Math.min(stepIndex + 1, scenario.steps.length)} of ${scenario.steps.length}`}</Badge> : null}
          </div>
          {step ? (
            <div className="mt-5 animate-fade-in" key={`${scenarioId}-${stepIndex}`}>
              <p className="text-xs font-semibold uppercase text-primary">{atlasAgents.find((agent) => agent.id === step.node)?.label}</p>
              <p className="mt-2 text-sm leading-relaxed">{step.narration}</p>
              {stepIndex === (scenario?.steps.length ?? 0) - 1 ? <p className="mt-4 border-l-2 border-primary pl-3 text-xs text-muted-foreground"><span className="font-semibold text-foreground">Outcome:</span> {scenario?.outcome}</p> : null}
            </div>
          ) : (
            <div className="mt-5">
              <p className="text-sm font-medium">Choose an example, then press Play.</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">The diagram is always complete. Playback simply traces a real sequence already recorded in Atlas.</p>
            </div>
          )}
        </aside>
      </section>

      <section className="grid gap-3 border border-border bg-secondary/30 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
        <span className="flex size-9 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary"><ShieldCheck className="size-4" /></span>
        <div>
          <p className="text-sm font-semibold">Governance</p>
          <p className="mt-0.5 text-sm text-muted-foreground">Agents propose. Deterministic code applies the rules. People review the evidence and make the decision.</p>
        </div>
        <Badge variant="outline" className="w-fit border-primary/40 bg-primary/10 text-primary">Human decision required</Badge>
      </section>
    </div>
  );
}
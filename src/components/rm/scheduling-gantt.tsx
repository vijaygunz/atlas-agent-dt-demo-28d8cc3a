import { AVAILABILITY_STYLES, weeklyAvailability } from "@/data/definitions";
import { allocations } from "@/data/seed";
import { Link, useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  allocationsFor,
  getPendingChange,
  proposeAllocationChange,
  updateOpportunityDates,
  useGanttVersion,
  weekLabel,
  weekStartDate,
} from "@/data/gantt";
import { engagementById, type ScheduleRow } from "@/data/resource-manager";
import { opportunities } from "@/data/seed";
import type { Allocation, Opportunity, Practitioner } from "@/data/types";
import { cn } from "@/lib/utils";
import { useRmViewing } from '@/data/rm-viewing';
import { weekTooltip, weekRange } from '@/data/calendar';
import { WorkforceChips } from '@/components/people/workforce-chips';
import { dailyRoster } from '@/data/workforce-review';

type Kind = "confirmed" | "soft" | "Sold" | "Verbally sold" | "Proposed";

const KIND_LABEL: Record<Kind, string> = {
  confirmed: "Confirmed",
  soft: "Soft-booked",
  Sold: "Pipeline — Sold",
  "Verbally sold": "Pipeline — Verbally sold",
  Proposed: "Pipeline — Proposed",
};

const HATCH = (c: string) =>
  `repeating-linear-gradient(135deg, color-mix(in oklch, ${c} 45%, transparent) 0 4px, color-mix(in oklch, ${c} 15%, transparent) 4px 8px)`;

function barStyle(kind: Kind): { className: string; style?: React.CSSProperties } {
  switch (kind) {
    case "confirmed":
      return { className: "bg-primary text-primary-foreground border border-primary" };
    case "soft":
      return { className: "bg-[oklch(0.78_0.16_75)] text-[oklch(0.25_0.05_75)] border-2 border-dashed border-[oklch(0.45_0.12_75)]" };
    case "Sold":
      return { className: "text-foreground border border-primary", style: { backgroundImage: HATCH("var(--primary)") } };
    case "Verbally sold":
      return { className: "text-foreground border border-[oklch(0.78_0.16_75)]", style: { backgroundImage: HATCH("oklch(0.78 0.16 75)") } };
    case "Proposed":
      return { className: "text-muted-foreground border border-dashed border-muted-foreground/60", style: { backgroundImage: HATCH("var(--muted-foreground)") } };
  }
}

export function GanttLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5"><span className="h-3 w-6 rounded-sm bg-availability"/>Available week</span>
      {(Object.keys(KIND_LABEL) as Kind[]).map((k) => {
        const s = barStyle(k);
        return (
          <span key={k} className="flex items-center gap-1.5">
            <span className={cn("h-3 w-6 rounded-sm", s.className)} style={s.style} />
            {KIND_LABEL[k]}
          </span>
        );
      })}
    </div>
  );
}

type Bar = {
  id: string;
  kind: Kind;
  label: string;
  start: number;
  end: number;
  allocation?: Allocation;
  opportunity?: Opportunity;
  practitioner?: Practitioner;
  pending?: boolean;
};

type Drag = { barId: string; mode: "move" | "start" | "end"; x0: number; start: number; end: number; moved: boolean };
type Select = { rowKey: string; from: number; to: number };
type Detail = { bar: Bar; x: number; y: number } | null;
type Confirm = { bar: Bar; start: number; end: number } | null;

const LABEL_W = 200;

export function SchedulingGantt({
  rows,
  view,
  windowWeeks,
  proposedBy,
}: {
  rows: ScheduleRow[];
  view: "people" | "engagement";
  windowWeeks: number;
  proposedBy: string;
}) {
  const viewing = useRmViewing();
  useGanttVersion();
  const navigate = useNavigate();
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [preview, setPreview] = useState<{ id: string; start: number; end: number } | null>(null);
  const [select, setSelect] = useState<Select | null>(null);
  const [detail, setDetail] = useState<Detail>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const N = windowWeeks;
  const cellW = () => ((gridRef.current?.clientWidth ?? 900) - LABEL_W) / N;
  const clamp = (w: number) => Math.max(0, Math.min(N - 1, w));

  const allocBar = (a: Allocation, label: string, p?: Practitioner): Bar => {
    const pending = getPendingChange(a.id);
    return {
      id: a.id,
      kind: a.status === "soft-hold" ? "soft" : "confirmed",
      label,
      start: a.startWeek,
      end: a.endWeek,
      allocation: a,
      ...(p ? { practitioner: p } : {}),
      pending: !!pending,
    };
  };

  // ---- rows
  type GRow = { key: string; title: ReactNode; person?:Practitioner; sub?: string; bars: Bar[]; prefill: { title: string; client?: string } };
  const sections: { heading?: string; rows: GRow[] }[] = [];

  if (view === "people") {
    sections.push({
      rows: rows.map((r) => {
        const p = r.practitioner;
        return {
          key: p.id,
          title: p.name,
          person:p,
          sub: `${p.grade} · ${p.skillSet}`,
          bars: allocationsFor(p.id).map((a) => allocBar(a, engagementById(a.engagementId)?.client ?? a.engagementId, p)),
          prefill: { title: `Booking for ${p.name}` },
        };
      }),
    });
  } else {
    const byEng = new Map<string, GRow[]>();
    rows.forEach((r) => {
      const p = r.practitioner;
      allocationsFor(p.id).forEach((a) => {
        const list = byEng.get(a.engagementId) ?? [];
        let row = list.find((x) => x.key === `${a.engagementId}-${p.id}`);
        if (!row) {
          const e = engagementById(a.engagementId);
          row = {
            key: `${a.engagementId}-${p.id}`,
            title: p.name,
            person:p,
            sub: p.grade,
            bars: [],
            prefill: { title: `Booking for ${p.name}`, ...(e ? { client: e.client } : {}) },
          };
          list.push(row);
        }
        row.bars.push(allocBar(a, p.name, p));
        byEng.set(a.engagementId, list);
      });
    });
    [...byEng.entries()].forEach(([id, list]) => {
      const e = engagementById(id);
      sections.push({ heading: e ? `${e.name} · ${e.client}` : id, rows: list });
    });
  }

  // Pipeline rows: opportunities matching the people currently in view.
  const caps = new Set(rows.map((r) => r.practitioner.capability));
  const countries = new Set(rows.map((r) => r.practitioner.country));
  const pipeline = opportunities.filter((o) => caps.has(o.capability) && countries.has(o.country));
  if (pipeline.length) {
    sections.push({
      heading: "Pipeline",
      rows: pipeline.map((o) => ({
        key: `opp-${o.id}`,
        title: o.name,
        sub: `${o.client} · ${o.probabilityPct}%`,
        bars: [{
          id: `opp-${o.id}`,
          kind: o.pipelineStage,
          label: `${o.pipelineStage} · ${o.requiredRoles.reduce((s, r) => s + r.count, 0)} roles`,
          start: o.expectedStartWeek,
          end: o.expectedStartWeek + o.durationWeeks - 1,
          opportunity: o,
        }],
        prefill: { title: o.name, client: o.client },
      })),
    });
  }

  // ---- pointer handlers
  function onBarDown(e: RPointerEvent, bar: Bar, mode: Drag["mode"]) {
    e.stopPropagation();
    if (viewing.isRm && (bar.practitioner ? !viewing.actIds.has(bar.practitioner.id) : !viewing.canAct)) { setDetail({ bar, x: e.clientX, y: e.clientY }); return; }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDetail(null);
    setDrag({ barId: bar.id, mode, x0: e.clientX, start: bar.start, end: bar.end, moved: false });
  }
  function onBarMove(e: RPointerEvent) {
    if (!drag) return;
    const dw = Math.round((e.clientX - drag.x0) / cellW());
    if (dw === 0 && !drag.moved) return;
    let { start, end } = drag;
    if (drag.mode === "move") { start += dw; end += dw; }
    if (drag.mode === "start") start = Math.min(drag.end, drag.start + dw);
    if (drag.mode === "end") end = Math.max(drag.start, drag.end + dw);
    if (start < 0) { end -= start; start = 0; }
    setDrag({ ...drag, moved: true });
    setPreview({ id: drag.barId, start, end });
  }
  function onBarUp(e: RPointerEvent, bar: Bar) {
    if (!drag) return;
    const p = preview && preview.id === bar.id ? preview : null;
    setDrag(null);
    setPreview(null);
    if (!drag.moved || !p || (p.start === bar.start && p.end === bar.end)) {
      setDetail({ bar, x: e.clientX, y: e.clientY });
      return;
    }
    if (bar.opportunity) updateOpportunityDates(bar.opportunity, p.start, p.end);
    else setConfirm({ bar, start: p.start, end: p.end });
  }

  function weekAt(e: RPointerEvent, el: HTMLElement) {
    const rect = el.getBoundingClientRect();
    return clamp(Math.floor((e.clientX - rect.left) / (rect.width / N)));
  }
  function onRowDown(e: RPointerEvent<HTMLDivElement>, key: string) {
    if (viewing.isRm && !viewing.canAct) return;
    setDetail(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    const w = weekAt(e, e.currentTarget);
    setSelect({ rowKey: key, from: w, to: w });
  }
  function onRowMove(e: RPointerEvent<HTMLDivElement>, key: string) {
    if (!select || select.rowKey !== key) return;
    setSelect({ ...select, to: weekAt(e, e.currentTarget) });
  }
  function onRowUp(row: GRow) {
    if (!select || select.rowKey !== row.key) return;
    const start = Math.min(select.from, select.to);
    const end = Math.max(select.from, select.to);
    setSelect(null);
    void navigate({
      to: "/request",
      search: { title: row.prefill.title, ...(row.prefill.client ? { client: row.prefill.client } : {}), start, end },
    });
  }

  const pct = (w: number) => `${(w / N) * 100}%`;

  return (
    <div className="space-y-3">
      <GanttLegend />
      <p className="text-xs text-muted-foreground">
        Drag a bar to move it, drag its edges to resize. Booking changes go to approvals; pipeline dates update straight away.
        Drag across an empty stretch of a row to request a new booking.
      </p>
      <div className="overflow-x-auto">
        <div ref={gridRef} className="min-w-[900px] select-none text-sm">
          {/* header */}
          <div className="flex border-b border-border text-[11px] text-muted-foreground">
            <div style={{ width: LABEL_W }} className="shrink-0 py-2 pr-3 font-medium">
              {view === "people" ? "Practitioner" : "Engagement / practitioner"}
            </div>
            <div className="relative flex flex-1">
              {Array.from({ length: N }, (_, i) => (
                <div key={i} title={weekTooltip(i)} className="flex-1 border-l border-border/60 px-1 py-2 text-center">{weekLabel(i)}</div>
              ))}
            </div>
          </div>

          {sections.map((sec, si) => (
            <div key={sec.heading ?? si}>
              {sec.heading ? (
                <div className="border-b border-border bg-secondary/50 px-2 py-1.5 text-xs font-semibold">{sec.heading}</div>
              ) : null}
              {sec.rows.map((row) => (
                <div key={row.key} className="flex border-b border-border/70">
                  <div style={{ width: LABEL_W }} className="shrink-0 truncate py-2 pr-3">
                    <p className="truncate font-medium">{row.title}</p>
                    {row.person&&<WorkforceChips person={row.person}/>}
                    {row.sub ? <p className="truncate text-[11px] text-muted-foreground">{row.sub}</p> : null}
                  </div>
                  <div
                    className="relative h-12 flex-1 cursor-crosshair"
                    onPointerDown={(e) => onRowDown(e, row.key)}
                    onPointerMove={(e) => onRowMove(e, row.key)}
                    onPointerUp={() => onRowUp(row)}
                  >
                    {Array.from({ length: N }, (_, i) => (
                      <div key={i} className={cn("absolute inset-y-0 flex border-l border-border/40", row.person && weeklyAvailability(row.person,i,allocations).counted ? "bg-availability/20" : "")} style={{ left: pct(i),width:pct(1) }}>{row.person&&dailyRoster(row.person,i).map(d=><span key={d.day} title={`${d.day} ${d.date}: ${d.working?'Working':'Non-working'}`} className={cn('flex-1',!d.working&&'bg-muted/80')}/>)}</div>
                    ))}
                    {select?.rowKey === row.key ? (
                      <div
                        className="absolute inset-y-1 rounded-sm border border-primary/60 bg-primary/10"
                        style={{ left: pct(Math.min(select.from, select.to)), width: pct(Math.abs(select.to - select.from) + 1) }}
                      />
                    ) : null}
                    {row.bars.map((bar, bi) => {
                      const live = preview?.id === bar.id ? preview : bar;
                      if (live.end < 0 || live.start > N - 1) return null;
                      const s = Math.max(0, live.start);
                      const e = Math.min(N - 1, live.end);
                      const st = barStyle(bar.kind);
                      const lanes = row.bars.length > 1 ? 2 : 1;
                      const top = lanes === 1 ? "6px" : bi % 2 === 0 ? "3px" : "25px";
                      const h = lanes === 1 ? "36px" : "19px";
                      return (
                        <div
                          key={bar.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${KIND_LABEL[bar.kind]}: ${bar.label}, weeks ${live.start + 1} to ${live.end + 1}`}
                          className={cn(
                            "absolute flex cursor-grab items-center overflow-hidden rounded-[4px] px-2 text-[11px] font-medium shadow-sm active:cursor-grabbing",
                            st.className,
                            preview?.id === bar.id && "ring-2 ring-foreground/40",
                          )}
                          style={{ ...st.style, left: pct(s), width: `calc(${pct(e - s + 1)} - 2px)`, top, height: h }}
                          onPointerDown={(ev) => onBarDown(ev, bar, "move")}
                          onPointerMove={onBarMove}
                          onPointerUp={(ev) => onBarUp(ev, bar)}
                          onKeyDown={(ev) => ev.key === "Enter" && setDetail({ bar, x: 400, y: 300 })}
                        >
                          <span
                            className="absolute inset-y-0 left-0 w-2 cursor-ew-resize"
                            onPointerDown={(ev) => onBarDown(ev, bar, "start")}
                          />
                          <span className="truncate">
                            {bar.pending ? "⏳ " : ""}
                            {bar.label}
                          </span>
                          <span
                            className="absolute inset-y-0 right-0 w-2 cursor-ew-resize"
                            onPointerDown={(ev) => onBarDown(ev, bar, "end")}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
          {sections.every((s) => s.rows.length === 0) ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nobody matches these filters.</p>
          ) : null}
        </div>
      </div>

      {detail ? <BarDetail detail={detail} onClose={() => setDetail(null)} /> : null}

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Propose new dates?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm ? (
                <>
                  {confirm.bar.practitioner?.name} on {confirm.bar.label} ({KIND_LABEL[confirm.bar.kind].toLowerCase()}):
                  {weekRange(confirm.bar.start,confirm.bar.end)} → {weekRange(confirm.start,confirm.end)}.
                  This goes to the approvals inbox as an allocation change. The booking stays as it is until approved.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm?.bar.allocation) proposeAllocationChange(confirm.bar.allocation, confirm.start, confirm.end, proposedBy);
                setConfirm(null);
              }}
            >
              Send for approval
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BarDetail({ detail, onClose }: { detail: NonNullable<Detail>; onClose: () => void }) {
  const { bar } = detail;
  const pending = bar.allocation ? getPendingChange(bar.allocation.id) : undefined;
  const left = Math.min(detail.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 300);
  return (
    <div
      className="fixed z-50 w-72 rounded-lg border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg"
      style={{ left, top: detail.y + 12 }}
      role="dialog"
      aria-label="Booking detail"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold">{KIND_LABEL[bar.kind]}</p>
        <button type="button" onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
      <dl className="mt-2 space-y-1 text-xs">
        {bar.practitioner ? <Row k="Practitioner" v={`${bar.practitioner.name} · ${bar.practitioner.grade}`} /> : null}
        {bar.allocation ? <Row k="Engagement" v={engagementById(bar.allocation.engagementId)?.name ?? ""} /> : null}
        {bar.allocation ? <Row k="Effort" v={`${bar.allocation.percent}%`} /> : null}
        {bar.opportunity ? <Row k="Opportunity" v={`${bar.opportunity.name} · ${bar.opportunity.client}`} /> : null}
        {bar.opportunity ? <Row k="Stage" v={`${bar.opportunity.pipelineStage} · ${bar.opportunity.probabilityPct}% probability`} /> : null}
        {bar.opportunity ? (
          <Row k="Roles" v={bar.opportunity.requiredRoles.map((r) => `${r.count}× ${r.grade} ${r.skillSet}`).join(", ")} />
        ) : null}
        <Row k="Dates" v={`${weekStartDate(bar.start)} → ${weekStartDate(bar.end + 1)} (weeks ${bar.start + 1}–${bar.end + 1})`} />
        {pending ? <Row k="Pending change" v={`weeks ${pending.startWeek + 1}–${pending.endWeek + 1}, awaiting approval`} /> : null}
      </dl>
      <Button asChild size="sm" variant="outline" className="mt-3 w-full">
        {bar.opportunity ? <Link to="/assignments">Open in Assignments</Link> : <Link to="/holds">Open bookings</Link>}
      </Button>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-24 shrink-0 text-muted-foreground">{k}</dt>
      <dd className="min-w-0">{v}</dd>
    </div>
  );
}

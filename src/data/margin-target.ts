/**
 * Margin vs target for the Offering Lead: live engagements (projected margin
 * from economics) and pipeline (estimate from pipeline profiling). The target
 * is a browser-local planning setting; floors stay per engagement.
 */
import { useSyncExternalStore } from "react";

import { getEngagementEconomics } from "./economics";
import { getPipeline } from "./pipeline-profile";
import { engagements } from "./seed";

export const DEFAULT_MARGIN_TARGET = 30;
const KEY = "atlas-margin-target";
let target = DEFAULT_MARGIN_TARGET;
let loaded = false;
let version = 0;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  const v = Number(window.localStorage.getItem(KEY));
  if (Number.isFinite(v) && v >= 5 && v <= 60) target = v;
}

export function getMarginTarget(): number {
  load();
  return target;
}

export function setMarginTarget(v: number) {
  target = Math.max(5, Math.min(60, Math.round(v)));
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, String(target));
  version += 1;
  listeners.forEach((l) => l());
}

export function useMarginTargetVersion(): number {
  return useSyncExternalStore(
    (cb) => {
      load();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => 0,
  );
}

export type MarginStatus = "Above target" | "Below target" | "Below floor";

export function statusOf(margin: number, floor: number, t = getMarginTarget()): MarginStatus {
  return margin < floor ? "Below floor" : margin < t ? "Below target" : "Above target";
}

export interface MarginRow {
  id: string;
  name: string;
  client: string;
  kind: "Live" | "Pipeline";
  marginPct: number;
  floorPct: number;
  status: MarginStatus;
}

export function getMarginRows(country = "Singapore"): MarginRow[] {
  const t = getMarginTarget();
  const live = engagements
    .filter((e) => e.country === country)
    .map((e) => getEngagementEconomics(e.id))
    .filter((x) => !!x)
    .map((x) => ({
      id: x.engagement.id,
      name: x.engagement.name,
      client: x.engagement.client,
      kind: "Live" as const,
      marginPct: x.projectedMarginPct,
      floorPct: x.floorPct,
      status: statusOf(x.projectedMarginPct, x.floorPct, t),
    }));
  const pipe = getPipeline(country).map((r) => ({
    id: r.opportunity.id,
    name: r.opportunity.name,
    client: r.opportunity.client,
    kind: "Pipeline" as const,
    marginPct: r.marginPct,
    floorPct: 20,
    status: statusOf(r.marginPct, 20, t),
  }));
  return [...live, ...pipe].sort((a, b) => a.marginPct - b.marginPct);
}

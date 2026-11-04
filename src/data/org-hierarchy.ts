/**
 * Editable org hierarchy: Business Unit → Portfolio → Offering. Each Offering
 * maps 1:1 to an existing Capability. Practitioner / Engagement / Opportunity
 * org fields are re-derived from this structure whenever it changes.
 */
import { useSyncExternalStore } from "react";

import { engagements, opportunities, practitioners } from "./seed";
import { ALL_CAPABILITIES, type Capability } from "./types";
import { workforceOrgPath } from './workforce-org';
export { offeringPortfolios, workforceOfferings, subOfferings } from './workforce-org';

export interface BusinessUnit { id: string; name: string }
export interface Portfolio { id: string; name: string; buId: string }
export interface Offering { capability: Capability; name: string; portfolioId: string }

export interface OrgHierarchy {
  businessUnits: BusinessUnit[];
  portfolios: Portfolio[];
  offerings: Offering[];
}

export type OrgLevel = "offering" | "portfolio" | "bu";

const DEFAULT: OrgHierarchy = {
  businessUnits: [
    { id: "bu-tt", name: "Technology & Transformation" },
    { id: "bu-srt", name: "Strategy, Risk & Transactions" },
  ],
  portfolios: [
    { id: "pf-eai", name: "Engineering, AI & Data", buId: "bu-tt" },
    { id: "pf-cyber", name: "Cyber & Strategic Risk", buId: "bu-tt" },
    { id: "pf-strat", name: "Strategy & Finance", buId: "bu-srt" },
  ],
  offerings: [
    { capability: "AI & Data", name: "AI & Data", portfolioId: "pf-eai" },
    { capability: "Cloud", name: "Cloud Engineering", portfolioId: "pf-eai" },
    { capability: "Cyber", name: "Cyber Defence", portfolioId: "pf-cyber" },
    { capability: "Risk", name: "Risk Advisory", portfolioId: "pf-cyber" },
    { capability: "Strategy", name: "Strategy", portfolioId: "pf-strat" },
    { capability: "Finance Transformation", name: "Finance Transformation", portfolioId: "pf-strat" },
    { capability: "Application Management Services", name: "Application Management Services", portfolioId: "pf-eai" },
    { capability: "Integration", name: "Integration", portfolioId: "pf-eai" },
    { capability: "Platform Engineering", name: "Platform Engineering", portfolioId: "pf-eai" },
    { capability: "ERP", name: "ERP", portfolioId: "pf-strat" },
  ],
};

const KEY = "atlas-org-hierarchy";
let state: OrgHierarchy = structuredClone(DEFAULT);
let version = 0;
let hydrated = false;
const listeners = new Set<() => void>();

function valid(h: unknown): h is OrgHierarchy {
  const o = h as OrgHierarchy;
  return (
    !!o && Array.isArray(o.businessUnits) && Array.isArray(o.portfolios) && Array.isArray(o.offerings) &&
    ALL_CAPABILITIES.every((c) => o.offerings.some((x) => x.capability === c))
  );
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (valid(saved)) state = saved;
  } catch {
    /* ignore */
  }
  applyToRecords();
}

export interface OrgPath { businessUnit: string; portfolio: string; offering: string }

export function orgPathFor(capability: Capability): OrgPath {
  const off = state.offerings.find((o) => o.capability === capability);
  const pf = state.portfolios.find((p) => p.id === off?.portfolioId);
  const bu = state.businessUnits.find((b) => b.id === pf?.buId);
  return { offering: off?.name ?? capability, portfolio: pf?.name ?? "Unassigned", businessUnit: bu?.name ?? "Unassigned" };
}

/** Rewrites the org fields on every record from the current hierarchy. */
export function applyToRecords() {
  practitioners.forEach(p => Object.assign(p, workforceOrgPath(p)));
  for (const list of [practitioners, engagements, opportunities] as const) {
    for (const r of list) Object.assign(r, orgPathFor(r.capability));
  }
}

function commit(next: OrgHierarchy) {
  state = next;
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, JSON.stringify(state));
  applyToRecords();
  version += 1;
  listeners.forEach((l) => l());
}

export function getHierarchy(): OrgHierarchy {
  hydrate();
  return state;
}

export function useOrgVersion(): number {
  return useSyncExternalStore(
    (cb) => {
      hydrate();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => version,
    () => 0,
  );
}

export function renameNode(kind: OrgLevel, id: string, name: string) {
  const n = name.trim().slice(0, 60);
  if (!n) return;
  const h = structuredClone(state);
  if (kind === "bu") h.businessUnits.forEach((b) => b.id === id && (b.name = n));
  if (kind === "portfolio") h.portfolios.forEach((p) => p.id === id && (p.name = n));
  if (kind === "offering") h.offerings.forEach((o) => o.capability === id && (o.name = n));
  commit(h);
}

export function moveOffering(capability: Capability, portfolioId: string) {
  const h = structuredClone(state);
  h.offerings.forEach((o) => o.capability === capability && (o.portfolioId = portfolioId));
  commit(h);
}

export function movePortfolio(portfolioId: string, buId: string) {
  const h = structuredClone(state);
  h.portfolios.forEach((p) => p.id === portfolioId && (p.buId = buId));
  commit(h);
}

export function resetHierarchy() {
  commit(structuredClone(DEFAULT));
}

/** Capabilities that fall under a node at the given level. */
export function capabilitiesUnder(level: OrgLevel, id: string): Capability[] {
  const h = state;
  if (level === "offering") return [id as Capability];
  const pfIds = level === "portfolio" ? [id] : h.portfolios.filter((p) => p.buId === id).map((p) => p.id);
  return h.offerings.filter((o) => pfIds.includes(o.portfolioId)).map((o) => o.capability);
}

export function nodesAt(level: OrgLevel): { id: string; name: string }[] {
  const h = getHierarchy();
  if (level === "offering") return h.offerings.map((o) => ({ id: o.capability, name: o.name }));
  if (level === "portfolio") return h.portfolios.map((p) => ({ id: p.id, name: p.name }));
  return h.businessUnits.map((b) => ({ id: b.id, name: b.name }));
}

/** The node at `level` that contains a capability. */
export function nodeForCapability(level: OrgLevel, capability: Capability): string {
  const off = state.offerings.find((o) => o.capability === capability)!;
  if (level === "offering") return off.capability;
  const pf = state.portfolios.find((p) => p.id === off.portfolioId)!;
  return level === "portfolio" ? pf.id : pf.buId;
}

applyToRecords();

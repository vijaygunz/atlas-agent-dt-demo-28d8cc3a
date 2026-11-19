/**
 * Hydration + live refresh for the Atlas demo data layer.
 *
 * Everything the app reads lives in the seeded in-memory arrays. On boot we
 * replace their contents with what the database holds, turn on write
 * mirroring, and poll the fast-moving slices so a second browser (or a second
 * device) sees an approval or an allocation change within a few seconds.
 *
 * All database access goes through server functions — the browser has no
 * direct access to the tables.
 */
import { loadAtlasData, loadAtlasLive } from "@/lib/atlas-data.functions";

import { weeklySnapshots } from "../history";
import {
  allocations,
  approvals,
  auditEvents,
  crossBorderSecondments,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "../seed";
import { hydrateInboxDecisions, type InboxDecisionRecord } from "../inbox-store";
import { hydrateConfirmations } from "../holds";
import { hydrateHolds, hydrateRequests, type SoftHoldRecord } from "../request-store";
import { hydrateEndorsements, type EndorsementRecord } from "../store";
import type { ResourceRequest } from "../request";
import type { ConfirmationRecord } from "../holds";
import { bumpAll } from "./bus";
import { reconcileDemoRecords } from "./demo-records";
import type { DemoRecordKind, DemoRecordRow } from "./demo-records";
import {
  rowToAllocation,
  rowToApproval,
  rowToAudit,
  rowToSecondment,
  rowToEngagement,
  rowToIndependence,
  rowToOpportunity,
  rowToPractitioner,
  rowToSnapshot,
} from "./mappers";
import { setStatus } from "./status";
import { enablePersistence, replaceContents, withoutSync } from "./sync";
import { applyToRecords } from "../org-hierarchy";
import { enrichEngagement } from "../firm-pool";
import { hydrateLanguageProfiles } from '@/locales/preferences';
import { isScenarioSandbox } from '../scenario-mode';
import { seedScenarioFixtures } from '../scenario-fixtures';
import { getActiveRegion } from '@/config/regions';
import { getSeaData } from '../sea-seed';
import { cleanWorkforceList } from '../workforce-retirement';

const LIVE_POLL_MS = 5000;

// Existing hosted demo databases predate the regional seed. Preserve the
// locally seeded non-Singapore markets until the one-time database seed is run.
const regionalPractitionerSeed = practitioners.filter((person) => person.country !== "Singapore");
const regionalEngagementSeed = engagements.filter((engagement) => engagement.country !== "Singapore");
const regionalAllocationSeed = allocations.filter((allocation) =>
  regionalPractitionerSeed.some((person) => person.id === allocation.practitionerId),
);
const regionalOpportunitySeed = opportunities.filter((opportunity) => opportunity.country !== "Singapore");
const regionalSecondmentSeed = [...crossBorderSecondments];
const regionalIndependenceSeed = independenceFlags.filter((flag) =>
  regionalPractitionerSeed.some((person) => person.id === flag.practitionerId),
);

let started = false;
let pollTimer: ReturnType<typeof setInterval> | null = null;

type Row = Record<string, unknown>;

function toDemoRecords(rows: Row[]): DemoRecordRow[] {
  return rows.map((r) => ({
    id: r['id'] as string,
    kind: r['kind'] as DemoRecordKind,
    payload: r['payload'],
  }));
}

function applyDemoRecords(incoming: DemoRecordRow[]) {
  const records = reconcileDemoRecords(incoming);
  hydrateLanguageProfiles(records);
  hydrateRequests(records.filter((r) => r.kind === "request").map((r) => r.payload as ResourceRequest));
  hydrateHolds(records.filter((r) => r.kind === "soft-hold").map((r) => r.payload as SoftHoldRecord));
  hydrateEndorsements(
    records.filter((r) => r.kind === "endorsement").map((r) => r.payload as EndorsementRecord),
  );
  hydrateConfirmations(
    records.filter((r) => r.kind === "confirmation").map((r) => r.payload as ConfirmationRecord),
  );
  hydrateInboxDecisions(
    records.filter((r) => r.kind === "inbox-decision").map((r) => r.payload as InboxDecisionRecord),
  );
}

async function fetchWithRetry() {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await loadAtlasData();
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function loadAll(): Promise<void> {
  if(getActiveRegion()==='SEA'){getSeaData();setStatus({state:'ready',error:null,writeError:null});bumpAll();return;}
  setStatus({ state: "loading", error: null });
  if(isScenarioSandbox()) { seedScenarioFixtures(); setStatus({state:'ready',error:null,writeError:null}); bumpAll(); return; }
  try {
    const data = await fetchWithRetry();
    for (const key of Object.keys(data) as (keyof typeof data)[]) {
      const rows = data[key];
      if (Array.isArray(rows)) Object.assign(data, { [key]: cleanWorkforceList(rows) });
    }
    if(getActiveRegion()!=='AP')return;

    // An empty table means the one-time seed has not run yet — in that case we
    // keep the locally generated dataset so the demo never shows blank charts.
    if (data.practitioners.length) {
      const remote = data.practitioners.map(rowToPractitioner);
      replaceContents(practitioners, [
        ...remote.filter((person) => person.country === "Singapore"),
        ...regionalPractitionerSeed,
      ]);
    }
    if (data.engagements.length) {
      const remote = data.engagements.map(rowToEngagement);
      replaceContents(engagements, [
        ...remote.filter((engagement) => engagement.country === "Singapore"),
        ...regionalEngagementSeed,
      ]);
    }
    if (data.allocations.length) {
      const remote = data.allocations.map(rowToAllocation);
      const regionalIds = new Set(regionalPractitionerSeed.map((person) => person.id));
      replaceContents(allocations, [
        ...remote.filter((allocation) => !regionalIds.has(allocation.practitionerId)),
        ...regionalAllocationSeed,
      ]);
    }
    if (data.opportunities.length) {
      const remote = data.opportunities.map(rowToOpportunity);
      replaceContents(opportunities, [
        ...remote.filter((opportunity) => opportunity.country === "Singapore"),
        ...regionalOpportunitySeed,
      ]);
    }
    if (data.independence_flags.length) {
      const remote = data.independence_flags.map(rowToIndependence);
      const regionalIds = new Set(regionalPractitionerSeed.map((person) => person.id));
      replaceContents(independenceFlags, [
        ...remote.filter((flag) => !regionalIds.has(flag.practitionerId) && flag.status === "green"),
        ...regionalIndependenceSeed,
      ]);
    }
    if (data.approvals.length) replaceContents(approvals, data.approvals.map(rowToApproval));
    if (data.audit_events.length) replaceContents(auditEvents, data.audit_events.map(rowToAudit));
    if (data.cross_border_secondments.length) {
      const remote = data.cross_border_secondments.map(rowToSecondment);
      replaceContents(
        crossBorderSecondments,
        [...remote.filter((secondment) => !regionalSecondmentSeed.some((seed) => seed.id === secondment.id)), ...regionalSecondmentSeed],
      );
    }
    if (data.weekly_snapshots.length)
      replaceContents(
        weeklySnapshots,
        data.weekly_snapshots
          .map(rowToSnapshot)
          .sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
      );

    applyDemoRecords(toDemoRecords(data.demo_records));

    enablePersistence();
    engagements.forEach(enrichEngagement);
    applyToRecords();
    setStatus({ state: "ready", error: null });
    bumpAll();
    startLivePolling();
  } catch (err) {
    setStatus({ state: "error", error: err instanceof Error ? err.message : String(err) });
  }
}

function startLivePolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    void refreshLive();
  }, LIVE_POLL_MS);
}

async function refreshLive() {
  if(getActiveRegion()!=='AP')return;
  if(isScenarioSandbox())return;
  if (typeof document !== "undefined" && document.hidden) return;
  try {
    const live = await loadAtlasLive();
    for (const key of Object.keys(live) as (keyof typeof live)[]) {
      const rows = live[key];
      if (Array.isArray(rows)) Object.assign(live, { [key]: cleanWorkforceList(rows) });
    }
    if(getActiveRegion()!=='AP')return;
    const regionalIds = new Set(regionalPractitionerSeed.map((person) => person.id));
    withoutSync(() => {
      replaceContents(approvals, live.approvals.map(rowToApproval));
      // The hosted database only holds Singapore rows; keep the locally seeded
      // regional allocations so the Core AP drill-downs never go blank.
      replaceContents(allocations, [
        ...live.allocations.map(rowToAllocation).filter((allocation) => !regionalIds.has(allocation.practitionerId)),
        ...regionalAllocationSeed,
      ]);
    });
    applyDemoRecords(toDemoRecords(live.demo_records));
    setStatus({state:'ready',error:null});
    bumpAll();
  } catch (err) {
    setStatus({error:`Background refresh failed: ${err instanceof Error?err.message:String(err)}`,lastRun:new Date().toISOString()});
  }
}

/** Kicks off hydration once per page load. */
export function startDataLayer(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void loadAll();
}

/** Retry affordance for the error state. */
export function retryDataLayer(): void {
  void loadAll();
}

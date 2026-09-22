/**
 * One-time seed: pushes the exact fictional dataset the prototype has always
 * shown (same names, same distributions, same Manager-grade utilisation dip,
 * same Bank A margin situation) into the Supabase tables.
 *
 * Run once with:  bun scripts/seed-supabase.ts
 * Pass --force to wipe and re-seed.
 */
import { createClient } from "@supabase/supabase-js";

import { weeklySnapshots } from "../src/data/history";
import {
  allocations,
  approvals,
  auditEvents,
  crossBorderSecondments,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "../src/data/seed";
import {
  allocationToRow,
  approvalToRow,
  auditToRow,
  engagementToRow,
  independenceToRow,
  opportunityToRow,
  practitionerToRow,
  snapshotToRow,
  secondmentToRow,
} from "../src/data/remote/mappers";

const url = process.env["SUPABASE_URL"]!;
const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
const force = process.argv.includes("--force");

const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function seed(table: string, rows: Record<string, unknown>[], keyColumn = "id") {
  const { count } = await db.from(table).select("*", { count: "exact", head: true });
  if (count && count > 0 && !force) {
    console.log(`- ${table}: already holds ${count} rows, skipped`);
    return;
  }
  if (force) await db.from(table).delete().neq(keyColumn, "___never___");
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200);
    const { error } = await db.from(table).upsert(batch);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`- ${table}: seeded ${rows.length} rows`);
}

async function main() {
  await seed("practitioners", practitioners.map(practitionerToRow));
  await seed("engagements", engagements.map(engagementToRow));
  await seed("allocations", allocations.map(allocationToRow));
  await seed("opportunities", opportunities.map(opportunityToRow));
  await seed("independence_flags", independenceFlags.map(independenceToRow));
  await seed("approvals", approvals.map(approvalToRow));
  await seed("audit_events", auditEvents.map(auditToRow));
  await seed("weekly_snapshots", weeklySnapshots.map(snapshotToRow), "week_start");
  await seed("cross_border_secondments", crossBorderSecondments.map(secondmentToRow));
  console.log("Seed complete.");
}

void main();

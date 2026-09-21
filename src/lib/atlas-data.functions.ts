/**
 * Server-side gateway for the Atlas demo data.
 *
 * The browser no longer reads or writes the database tables directly: the
 * tables are locked down (no anon/authenticated access at all) and every read
 * and write goes through these server functions, which use the privileged
 * server client behind a strict table/column allowlist.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TABLES = [
  "practitioners",
  "engagements",
  "allocations",
  "opportunities",
  "independence_flags",
  "approvals",
  "audit_events",
  "weekly_snapshots",
  "demo_records",
] as const;

type AtlasTable = (typeof TABLES)[number];

/** Primary key column per table — nothing else may be used as a delete filter. */
const PRIMARY_KEY: Record<AtlasTable, string> = {
  practitioners: "id",
  engagements: "id",
  allocations: "id",
  opportunities: "id",
  independence_flags: "id",
  approvals: "id",
  audit_events: "id",
  weekly_snapshots: "week_start",
  demo_records: "id",
};

const tableSchema = z.enum(TABLES);

const rowSchema = z.record(z.string(), z.unknown());

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Row = Record<string, Json>;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function selectAll(table: AtlasTable): Promise<Row[]> {
  const client = await admin();
  const rows: Row[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from(table as never)
      .select("*")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const page = (data ?? []) as Row[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

/** One round trip that hydrates the whole demo dataset. */
export const loadAtlasData = createServerFn({ method: "GET" }).handler(async () => {
  const [
    practitioners,
    engagements,
    allocations,
    opportunities,
    independence_flags,
    approvals,
    audit_events,
    weekly_snapshots,
    demo_records,
  ] = await Promise.all([
    selectAll("practitioners"),
    selectAll("engagements"),
    selectAll("allocations"),
    selectAll("opportunities"),
    selectAll("independence_flags"),
    selectAll("approvals"),
    selectAll("audit_events"),
    selectAll("weekly_snapshots"),
    selectAll("demo_records"),
  ]);


  return {
    practitioners,
    engagements,
    allocations,
    opportunities,
    independence_flags,
    approvals,
    audit_events,
    weekly_snapshots,
    demo_records,
  };
});

/** The fast-moving slices, polled so other tabs/devices keep in step. */
export const loadAtlasLive = createServerFn({ method: "GET" }).handler(async () => {
  const [approvals, allocations, demo_records] = await Promise.all([
    selectAll("approvals"),
    selectAll("allocations"),
    selectAll("demo_records"),
  ]);
  return { approvals, allocations, demo_records };
});

export const upsertAtlasRows = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({ table: tableSchema, rows: z.array(rowSchema).min(1).max(500) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const client = await admin();
    const { error } = await client.from(data.table as never).upsert(data.rows as never);
    if (error) throw new Error(`${data.table}: ${error.message}`);
    return { ok: true };
  });

export const deleteAtlasRow = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z
      .object({ table: tableSchema, key: z.string().min(1), value: z.string().min(1).max(200) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    if (data.key !== PRIMARY_KEY[data.table]) {
      throw new Error("Unsupported filter column");
    }
    const client = await admin();
    const { error } = await client
      .from(data.table as never)
      .delete()
      .eq(data.key, data.value);
    if (error) throw new Error(`${data.table}: ${error.message}`);
    return { ok: true };
  });

import { deleteAtlasRow, upsertAtlasRows } from "@/lib/atlas-data.functions";

import { reportWriteError } from "./status";
import { isPersistenceEnabled } from "./sync";

export type DemoRecordKind =
  | "request"
  | "soft-hold"
  | "endorsement"
  | "confirmation"
  | "inbox-decision"
  | "language-profile";

export interface DemoRecordRow<T = unknown> {
  id: string;
  kind: DemoRecordKind;
  payload: T;
}

/** Session artefacts that have no first-class table of their own. */
export function saveDemoRecord(kind: DemoRecordKind, id: string, payload: unknown): void {
  if (!isPersistenceEnabled()) return;
  pendingDeletes.delete(id);
  pendingWrites.set(id, { row: { id, kind, payload }, until: Date.now() + SETTLE_MS });
  void upsertAtlasRows({
    data: { table: "demo_records", rows: [{ id, kind, payload } as never] },
  }).catch((error: unknown) =>
    reportWriteError(`demo_records: ${error instanceof Error ? error.message : String(error)}`),
  );
}

export function deleteDemoRecord(id: string): void {
  if (!isPersistenceEnabled()) return;
  pendingWrites.delete(id);
  pendingDeletes.set(id, Date.now() + SETTLE_MS);
  void deleteAtlasRow({ data: { table: "demo_records", key: "id", value: id } }).catch(
    (error: unknown) =>
      reportWriteError(`demo_records: ${error instanceof Error ? error.message : String(error)}`),
  );
}

/**
 * Local intent wins over a stale read.
 *
 * Writes are optimistic and the live poll runs every few seconds, so a record
 * just saved (or just deleted) can still be missing from — or present in — the
 * next response. We remember that intent briefly and reconcile each poll
 * against it, which stops a decision from flickering back on screen.
 */
const SETTLE_MS = 12_000;
const pendingWrites = new Map<string, { row: DemoRecordRow; until: number }>();
const pendingDeletes = new Map<string, number>();

function sweep(now: number) {
  pendingWrites.forEach((v, k) => {
    if (v.until < now) pendingWrites.delete(k);
  });
  pendingDeletes.forEach((until, k) => {
    if (until < now) pendingDeletes.delete(k);
  });
}

export function reconcileDemoRecords(rows: DemoRecordRow[]): DemoRecordRow[] {
  const now = Date.now();
  sweep(now);
  const merged = rows.filter((r) => !pendingDeletes.has(r.id));
  const seen = new Set(merged.map((r) => r.id));
  pendingWrites.forEach(({ row }) => {
    if (!seen.has(row.id)) merged.push(row);
  });
  return merged;
}

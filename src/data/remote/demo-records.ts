import { deleteAtlasRow, upsertAtlasRows } from "@/lib/atlas-data.functions";

import { reportWriteError } from "./status";
import { isPersistenceEnabled } from "./sync";

export type DemoRecordKind =
  | "request"
  | "soft-hold"
  | "endorsement"
  | "confirmation"
  | "inbox-decision";

export interface DemoRecordRow<T = unknown> {
  id: string;
  kind: DemoRecordKind;
  payload: T;
}

/** Session artefacts that have no first-class table of their own. */
export function saveDemoRecord(kind: DemoRecordKind, id: string, payload: unknown): void {
  if (!isPersistenceEnabled()) return;
  void upsertAtlasRows({
    data: { table: "demo_records", rows: [{ id, kind, payload } as never] },
  }).catch((error: unknown) =>
    reportWriteError(`demo_records: ${error instanceof Error ? error.message : String(error)}`),
  );
}

export function deleteDemoRecord(id: string): void {
  if (!isPersistenceEnabled()) return;
  void deleteAtlasRow({ data: { table: "demo_records", key: "id", value: id } }).catch(
    (error: unknown) =>
      reportWriteError(`demo_records: ${error instanceof Error ? error.message : String(error)}`),
  );
}

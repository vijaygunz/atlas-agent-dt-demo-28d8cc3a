import { supabase } from "@/integrations/supabase/client";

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
  void supabase
    .from("demo_records")
    .upsert({ id, kind, payload: payload as never })
    .then(({ error }) => {
      if (error) reportWriteError(`demo_records: ${error.message}`);
    });
}

export function deleteDemoRecord(id: string): void {
  if (!isPersistenceEnabled()) return;
  void supabase
    .from("demo_records")
    .delete()
    .eq("id", id)
    .then(({ error }) => {
      if (error) reportWriteError(`demo_records: ${error.message}`);
    });
}

export async function loadDemoRecords(): Promise<DemoRecordRow[]> {
  const { data, error } = await supabase
    .from("demo_records")
    .select("id, kind, payload")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    kind: r.kind as DemoRecordKind,
    payload: r.payload,
  }));
}

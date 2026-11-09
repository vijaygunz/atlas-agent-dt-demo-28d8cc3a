/**
 * Synced arrays.
 *
 * The whole app reads the seeded arrays synchronously (`allocations`,
 * `approvals`, `auditEvents`, ...). To move state into the database without
 * touching a single selector or page, those arrays are replaced by arrays that
 * mirror every `push` / `splice` to Supabase in the background. Reads stay
 * instant and synchronous; the network write is optimistic and fire-and-forget.
 */
import { deleteAtlasRow, upsertAtlasRows } from "@/lib/atlas-data.functions";

import { reportWriteError } from "./status";
import { isScenarioSandbox } from '../scenario-mode';
import { getActiveRegion } from '@/config/regions';

export interface SyncConfig<T> {
  table: string;
  toRow: (item: T) => Record<string, unknown>;
  /** Primary key column, defaults to `id`. */
  key?: string;
  /** Primary key value for an item, defaults to `item.id`. */
  keyOf?: (item: T) => string;
}

let persistEnabled = false;
let quiet = false;

/** Turned on once hydration has finished, so seeding never echoes back. */
export function enablePersistence(): void {
  persistEnabled = true;
}

export function isPersistenceEnabled(): boolean {
  return persistEnabled && !isScenarioSandbox() && getActiveRegion()==='AP';
}

/** Runs a mutation without mirroring it to the database (used by hydration). */
export function withoutSync<T>(fn: () => T): T {
  const previous = quiet;
  quiet = true;
  try {
    return fn();
  } finally {
    quiet = previous;
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function insertRows(table: string, rows: Record<string, unknown>[]) {
  try {
    await upsertAtlasRows({ data: { table: table as never, rows: rows as never } });
  } catch (error) {
    reportWriteError(`${table}: ${describe(error)}`);
  }
}

async function deleteRow(table: string, key: string, value: string) {
  try {
    await deleteAtlasRow({ data: { table: table as never, key, value } });
  } catch (error) {
    reportWriteError(`${table}: ${describe(error)}`);
  }
}

class SyncedArray<T> extends Array<T> {
  config!: SyncConfig<T>;

  static override get [Symbol.species]() {
    return Array;
  }

  override push(...items: T[]): number {
    const length = super.push(...items);
    if (isPersistenceEnabled() && !quiet && items.length > 0) {
      void insertRows(this.config.table, items.map(this.config.toRow));
    }
    return length;
  }

  override splice(start: number, deleteCount?: number, ...items: T[]): T[] {
    const removed =
      deleteCount === undefined
        ? super.splice(start)
        : super.splice(start, deleteCount, ...items);
    if (isPersistenceEnabled() && !quiet) {
      const key = this.config.key ?? "id";
      const keyOf = this.config.keyOf ?? ((item: T) => (item as { id: string }).id);
      removed.forEach((item) => void deleteRow(this.config.table, key, keyOf(item)));
      if (items.length > 0) void insertRows(this.config.table, items.map(this.config.toRow));
    }
    return removed;
  }
}

export function makeSynced<T>(items: T[], config: SyncConfig<T>): T[] {
  const arr = new SyncedArray<T>();
  arr.config = config;
  Array.prototype.push.apply(arr, items);
  return arr as unknown as T[];
}

function configOf<T>(arr: T[]): SyncConfig<T> | undefined {
  return arr instanceof SyncedArray ? (arr.config as SyncConfig<T>) : undefined;
}

/** Replaces an array's contents in place, without writing back. */
export function replaceContents<T>(arr: T[], items: T[]): void {
  withoutSync(() => {
    arr.length = 0;
    Array.prototype.push.apply(arr, items);
  });
}

/** Applies an in-place edit to an existing row and mirrors it to the database. */
export function persistUpdate<T>(arr: T[], item: T): void {
  const config = configOf(arr);
  if (!config || !isPersistenceEnabled() || quiet) return;
  void insertRows(config.table, [config.toRow(item)]);
}

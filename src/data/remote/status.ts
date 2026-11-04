import { useSyncExternalStore } from "react";

export type LoadState = "idle" | "loading" | "ready" | "error";

interface Status {
  state: LoadState;
  error: string | null;
  /** Last background write failure, surfaced quietly in the UI. */
  writeError: string | null;
  lastUpdated?: string;
  lastRun?: string;
}

let status: Status = { state: "idle", error: null, writeError: null };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function setStatus(next: Partial<Status>): void {
  status = { ...status, ...next, ...(next.state==='ready'?{lastUpdated:new Date().toISOString(),lastRun:new Date().toISOString()}:{}),...(next.state==='error'?{lastRun:new Date().toISOString()}:{} ) };
  emit();
}

export function getStatus(): Status {
  return status;
}

export function reportWriteError(message: string): void {
  // eslint-disable-next-line no-console
  console.warn("[atlas] write failed —", message);
  setStatus({ writeError: message });
}

const SERVER_STATUS: Status = { state: "idle", error: null, writeError: null };

export function useDataStatus(): Status {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
    () => SERVER_STATUS,
  );
}

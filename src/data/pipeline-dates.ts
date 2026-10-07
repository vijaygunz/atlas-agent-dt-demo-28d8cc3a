/**
 * Browser-stored pipeline (opportunity) date overrides from Gantt drags.
 * Re-applied whenever opportunities are enriched (seed + hydration).
 */
const KEY = "atlas-pipeline-dates";
type Override = { expectedStartWeek: number; durationWeeks: number };

function read(): Record<string, Override> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, Override>;
  } catch {
    return {};
  }
}

export function savePipelineDates(id: string, o: Override) {
  if (typeof window === "undefined") return;
  const all = read();
  all[id] = o;
  window.localStorage.setItem(KEY, JSON.stringify(all));
}

export function applyPipelineDates<T extends { id: string; expectedStartWeek: number; durationWeeks: number }>(o: T): T {
  const ov = read()[o.id];
  if (ov) {
    o.expectedStartWeek = ov.expectedStartWeek;
    o.durationWeeks = ov.durationWeeks;
  }
  return o;
}

export function clearPipelineDates() {
  if (typeof window !== "undefined") window.localStorage.removeItem(KEY);
}

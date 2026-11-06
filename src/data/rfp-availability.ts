import { allocations } from './seed';
import { getAvailabilityForecast, type AvailabilityWeek } from './profile';
export const RFP_GROUPS = ['Free', 'Rolling off before the window', 'Possible'] as const;
export type RfpGroup = typeof RFP_GROUPS[number];
export function classifyRfpWindow(id: string, from: number, duration: number, percent: number, forecast: AvailabilityWeek[] = getAvailabilityForecast(id)): RfpGroup | null {
  const win = forecast.slice(from, from + duration);
  if (from < 0 || from + duration > 52 || win.length !== duration || !win.every(w => w.availability.workingDays > 0 && !w.onLeave)) return null;
  // Confirmed capacity and leave must satisfy the requested effort every week.
  if (win.some(w => w.availability.bookedDays - w.availability.softDays > w.availability.workingDays * (1 - percent / 100))) return null;
  if (win.some(w => w.pipelineProbabilities.some(p => p >= 60))) return null;
  if (win.some(w => w.status === 'soft-hold' || w.pipelineProbabilities.some(p => p > 0 && p < 60))) return 'Possible';
  if (win.some(w => w.allocatedPct > 0 || w.availablePct < percent)) return null;
  return allocations.some(a => a.practitionerId === id && a.status === 'confirmed' && a.startWeek < from && a.endWeek >= 0 && a.endWeek < from) ? 'Rolling off before the window' : 'Free';
}
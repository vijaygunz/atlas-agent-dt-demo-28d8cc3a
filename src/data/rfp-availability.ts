import { allocations } from './seed';
import { getAvailabilityForecast, type AvailabilityWeek } from './profile';
import { getProfile } from './profile';
import { weeklyAvailability } from './definitions';
import { weeks } from './calendar';
export const RFP_GROUPS = ['Free', 'Rolling off before the window', 'Possible'] as const;
export type RfpGroup = typeof RFP_GROUPS[number];
export function classifyRfpWindow(id: string, from: number, duration: number, percent: number, forecast: AvailabilityWeek[] = getAvailabilityForecast(id)): RfpGroup | null {
  const win = forecast[0]?.week === from && forecast.length === duration ? forecast : forecast.slice(from, from + duration);
  if (from < 0 || from + duration > 52 || win.length !== duration || !win.every(w => w.availability.workingDays > 0 && !w.onLeave)) return null;
  // Confirmed capacity and leave must satisfy the requested effort every week.
  const person = getProfile(id)?.practitioner;
  if (!person) return null;
  const confirmed = allocations.filter(a => a.practitionerId === id && a.status === 'confirmed');
  if (win.some(w => {
    const capacity = weeklyAvailability(person, w.week, confirmed, new Date(weeks[0]?.startDate ?? '2026-11-02'));
    return capacity.freeDays < capacity.workingDays * percent / 100;
  })) return null;
  if (win.some(w => w.pipelineProbabilities.some(p => p >= 60))) return null;
  if (win.some(w => w.status === 'soft-hold' || w.pipelineProbabilities.some(p => p > 0 && p < 60))) return 'Possible';
  if (win.some(w => w.allocatedPct > 0 || w.availablePct < percent)) return null;
  return allocations.some(a => a.practitionerId === id && a.status === 'confirmed' && a.startWeek < from && a.endWeek >= 0 && a.endWeek < from) ? 'Rolling off before the window' : 'Free';
}
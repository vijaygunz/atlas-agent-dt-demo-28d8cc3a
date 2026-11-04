import { createLocalList } from './local-store';
export type DashboardRole = 'rm' | 'floating-rm' | 'rm-lead-director' | 'pod-leader';
export const TILE_DEFINITIONS = {
 resources: ['My resources', 'All people in the selected view.'], bench: ['Bench', 'Active people with more than five free days over the next three weeks.'], demand: ['Open demand', 'Average probability-weighted role FTE over the next thirteen weeks.'], actions: ['Needs action', 'Soft-bookings and sold role lines awaiting staffing.'], leave: ['On leave this week', 'Active people with leave in the current calendar week.'], active: ['Active people', 'People who have started and have not departed.'], available: ['People with availability', 'Active people with free capacity this week, excluding leave.'], availabilityFte: ['Availability FTE', 'Unbooked contracted capacity this week, excluding leave.'], availabilityPct: ['Availability % of active', 'Free FTE as a share of active contracted FTE.'], soldSoon: ['Sold assignments starting in 6 weeks', 'Sold role lines starting within the next six weeks.'], noWork: ['No work in sight (heads and FTE)', 'Active people with no booking or matching pipeline role in thirteen weeks.'], limited: ['Limited capacity', 'Active people with some but less than 0.4 free FTE this week.'], freeDays: ['Average free days per person next 4 weeks', 'FTE-weighted free working days per active person over four weeks.'], ageing: ['Bench ageing', 'Average elapsed days since the latest booking ended or employment began.'], starting: ['Starting soon', 'People whose employment starts within six weeks.'], leaving: ['Leaving soon', 'People departing within six weeks; individual dates stay restricted.'], portfolioActions: ['Needs action across the portfolio', 'Soft-bookings and sold role lines across Technology & Transformation.'], help: ['Books needing help', 'Books with a rising bench estimate or unmatched open demand.'], unfilled: ['Open demand unfilled', 'Role FTE still awaiting an in-platform staffing proposal.'], podPeople: ["My pods’ people", 'People in the pod leader’s assigned pods.'], podAvailability: ['Pod availability', 'Free FTE this week among active pod members.'], podRoles: ['Roles to staff', 'Open role lines matching the pod members’ countries and capabilities.'],
} as const;
export type TileId = keyof typeof TILE_DEFINITIONS;
export const ALL_TILE_IDS = Object.keys(TILE_DEFINITIONS) as TileId[];
export function roleDefaults(role: DashboardRole): TileId[] {
 if (role === 'floating-rm') return ['portfolioActions', 'help', 'unfilled'];
 if (role === 'pod-leader') return ['podPeople', 'podAvailability', 'podRoles'];
 if (role === 'rm-lead-director') return ['resources','bench','availabilityFte','actions'];
 return ['resources','bench','demand','actions'];
}
const layouts = createLocalList<{ id: string; tiles: TileId[] }>('atlas-dashboard-tiles');
export const useDashboardLayoutVersion = layouts.useVersion;
export function getDashboardTiles(userId: string, role: DashboardRole): TileId[] { return layouts.all().find(l => l.id === userId)?.tiles.filter(id => ALL_TILE_IDS.includes(id)) ?? roleDefaults(role); }
export function saveDashboardTiles(userId: string, tiles: TileId[]) { layouts.set([{ id: userId, tiles: [...new Set(tiles)].filter(id => ALL_TILE_IDS.includes(id)) }, ...layouts.all().filter(l => l.id !== userId)]); }
export function resetDashboardTiles(userId: string) { layouts.set(layouts.all().filter(l => l.id !== userId)); }
export function reorderTiles(tiles: TileId[], from: TileId, to: TileId): TileId[] { const result = [...tiles]; const a = result.indexOf(from), b = result.indexOf(to); if (a < 0 || b < 0) return result; result.splice(a, 1); result.splice(b, 0, from); return result; }

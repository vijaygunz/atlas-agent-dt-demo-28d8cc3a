import type { RegionProfile } from '@/config/regions';

export type SeaAlertSeverity='High'|'Medium'|'Low';
export const SEA_ALERT_IDS=['overdue-demand','sold-gap','overallocated','bench-no-firm','extended-bench','multiple-soft','high-win-start','overlap','leave-holiday'] as const;
export type SeaAlertRuleId=typeof SEA_ALERT_IDS[number];
export interface SeaAlertRule {id:SeaAlertRuleId;name:string;description:string;threshold:number;severity:SeaAlertSeverity;enabled:boolean}
export interface SeaAlertThresholds {overdueDays:number;soldGapRoles:number;multipleSoftBookings:number;overlapToleranceHours:number;clashToleranceHours:number}
export const DEFAULT_SEA_ALERT_THRESHOLDS:SeaAlertThresholds={overdueDays:0,soldGapRoles:0,multipleSoftBookings:1,overlapToleranceHours:0,clashToleranceHours:0};
export function seedSeaAlertRules(profile:RegionProfile):SeaAlertRule[]{
  const thresholds={...DEFAULT_SEA_ALERT_THRESHOLDS,...profile.seaAlertThresholds};
  return [
    {id:'overdue-demand',name:'Overdue demands',description:'Open role with nobody assigned, past its start by more than the threshold days.',threshold:thresholds.overdueDays,severity:'High',enabled:true},
    {id:'sold-gap',name:'Sold project gaps',description:'Sold project has more unfilled active roles than the threshold count.',threshold:thresholds.soldGapRoles,severity:'High',enabled:true},
    {id:'overallocated',name:'Overallocated',description:'Billable hours exceed the weekly hour threshold; all win bands count.',threshold:profile.overallocationHours,severity:'High',enabled:true},
    {id:'bench-no-firm',name:'Bench with no firm bookings',description:'Unassigned this week with no positive-hours Sold booking in the next threshold weeks.',threshold:profile.upcomingBenchWeeks,severity:'Medium',enabled:true},
    {id:'extended-bench',name:'Extended bench',description:'Unassigned continuously for more than the threshold completed weeks.',threshold:profile.benchAlertWeeks,severity:'Medium',enabled:true},
    {id:'multiple-soft',name:'Multiple soft bookings',description:'More than the threshold count of positive-hours non-Sold bookings in one week.',threshold:thresholds.multipleSoftBookings,severity:'Medium',enabled:true},
    {id:'high-win-start',name:'Imminent high-win starts',description:'Unassigned High Win role starts today or within the threshold weeks.',threshold:profile.highWinStartWeeks,severity:'High',enabled:true},
    {id:'overlap',name:'Overlapping bookings',description:'All-activity booked hours exceed available day or week hours by more than the tolerance.',threshold:thresholds.overlapToleranceHours,severity:'High',enabled:true},
    {id:'leave-holiday',name:'Leave or public holiday clash',description:'Booked hours exceed usable hours on a leave day, or holiday hours exceed the tolerance.',threshold:thresholds.clashToleranceHours,severity:'Medium',enabled:true},
  ];
}
export function validSeaAlertRule(rule:SeaAlertRule){return SEA_ALERT_IDS.includes(rule.id)&&!!rule.name.trim()&&!!rule.description.trim()&&['High','Medium','Low'].includes(rule.severity)&&typeof rule.enabled==='boolean'&&Number.isFinite(rule.threshold)&&rule.threshold>=0&&(!['overallocated','bench-no-firm','extended-bench','high-win-start'].includes(rule.id)||rule.threshold>0)&&(!['bench-no-firm','extended-bench','high-win-start','multiple-soft','sold-gap','overdue-demand'].includes(rule.id)||Number.isInteger(rule.threshold))&&(!['bench-no-firm','extended-bench','high-win-start'].includes(rule.id)||rule.threshold<=52);}
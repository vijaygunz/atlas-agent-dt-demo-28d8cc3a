import { createLocalList } from './local-store';
import type { Practitioner, WorkingDay } from './types';
export interface DatedPattern {id:string;start:string;end:string;days:WorkingDay[]}
export const datedPatterns=createLocalList<DatedPattern>('atlas-dated-working-patterns');
export function workingDaysOn(p:Practitioner,date:string):WorkingDay[]{return datedPatterns.all().find(r=>r.id===p.id&&r.start<=date&&r.end>=date)?.days??p.workingDays;}
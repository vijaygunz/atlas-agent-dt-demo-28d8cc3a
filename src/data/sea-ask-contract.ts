import { z } from 'zod';

export const SEA_ASK_TOOLS = ['search_people','person_schedule','engagement_summary','utilisation','bench','open_roles','alerts','leakage','change_history','definitions'] as const;
export const seaAskPlanSchema = z.object({tool:z.enum(SEA_ASK_TOOLS),industry:z.string().max(60).default(''),minIndustryYears:z.number().min(0).max(40).default(0),country:z.string().max(60).default(''),skills:z.array(z.string().max(80)).max(30).default([]),level:z.string().max(50).default(''),language:z.string().max(50).default(''),from:z.string().default(''),to:z.string().default(''),minWeeklyHours:z.number().min(0).max(168).default(0),personId:z.string().max(80).default(''),engagementId:z.string().max(80).default(''),band:z.string().max(30).default('')});
export type SeaAskPlan = z.infer<typeof seaAskPlanSchema>;
export interface SeaAskTable {title:string;columns:string[];rows:(string|number|null)[][]}
export interface SeaAskSource {page:string;filters:Record<string,unknown>;detail:string}
export interface SeaAskEvidence {answer:string;tables:SeaAskTable[];sources:SeaAskSource[];asOf:string;tools:string[]}
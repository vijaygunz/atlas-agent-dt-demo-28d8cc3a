import { getRegionProfile, countryInRegion } from '@/config/regions';
/** Weekly available headcount per grade (on-leave excluded) and pyramid ratio vs plan. */
import { weeks } from "./calendar";
import { practitioners } from "./seed";
import { isOnLeave, PLAN_PYRAMID } from "./selectors";
import { GRADES, type Grade } from "./types";

const JUNIOR: Grade[] = ["Analyst", "Consultant", "Senior Consultant"];

export interface GradeMix {
  weeks: typeof weeks;
  rows: { grade: Grade; perWeek: number[] }[];
  ratio: number;
  planRatio: number;
  belowPlan: boolean;
}

export function getGradeMixByWeek(country = "Singapore"): GradeMix {
  const pool = practitioners.filter((p) => p.country === country);
  const rows = [...GRADES].reverse().map((grade) => ({
    grade,
    perWeek: Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) =>
      pool.filter((p) => p.grade === grade && !isOnLeave(p, w)).length,
    ),
  }));
  const sum = (gs: Grade[]) => pool.filter((p) => gs.includes(p.grade)).length;
  const seniors = GRADES.filter((g) => !JUNIOR.includes(g));
  const ratio = Math.round((sum(JUNIOR) / Math.max(1, sum(seniors))) * 10) / 10;
  const planRatio =
    Math.round(
      (JUNIOR.reduce((s, g) => s + PLAN_PYRAMID[g], 0) / seniors.reduce((s, g) => s + PLAN_PYRAMID[g], 0)) * 10,
    ) / 10;
  return { weeks, rows, ratio, planRatio, belowPlan: Math.abs(ratio - planRatio) > 0.5 };
}

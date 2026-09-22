import { weeks } from "./calendar";
import { getOpportunityMatches } from "./matching";
import { approvals, opportunities } from "./seed";
import {
  getBench,
  getOverallUtilisation,
  getPyramidVsPlan,
  getSoftHolds,
  getUtilisationByWeek,
} from "./selectors";
import { GRADES } from "./types";

export type SignalTone = "risk" | "opportunity" | "neutral";

export interface DigestSignal {
  id: string;
  kind: "Top risk" | "Top opportunity" | "Pyramid drift" | "Bench trend" | "Forecast accuracy";
  headline: string;
  detail: string;
  metric: string;
  tone: SignalTone;
  action: string;
}

export interface WeeklyDigest {
  weekLabel: string;
  generatedAt: string;
  summary: string;
  signals: DigestSignal[];
}

export function getWeeklyDigest(): WeeklyDigest {
  const utilisation = getUtilisationByWeek();
  const overall = getOverallUtilisation();
  const bench = getBench(3, 5);
  const holds = getSoftHolds();
  const matches = getOpportunityMatches();
  const pyramid = getPyramidVsPlan();

  // --- Top risk: deepest grade-level dip in the window.
  let worst = { grade: GRADES[0]!, pct: 100, label: weeks[0]!.label };
  GRADES.forEach((grade) => {
    getUtilisationByWeek({ grade }).forEach((p) => {
      if (p.week > 0 && p.utilisationPct < worst.pct)
        worst = { grade, pct: p.utilisationPct, label: p.label };
    });
  });

  // --- Top opportunity: highest probability-weighted value that is staffable.
  const ranked = [...matches].sort(
    (a, b) =>
      b.opportunity.probabilityPct * b.coveragePct - a.opportunity.probabilityPct * a.coveragePct,
  );
  const top = ranked[0]!;

  // --- Pyramid drift: largest absolute deviation from plan.
  const drift = [...pyramid].sort((a, b) => Math.abs(b.deviationPct) - Math.abs(a.deviationPct))[0]!;

  // --- Bench trend: this window vs a 6-week horizon.
  // Like-for-like: same share of the horizon unallocated (5 of 15 days, 10 of 30).
  const benchLater = getBench(6, 10);
  const benchDelta = benchLater.length - bench.length;

  // --- Forecast accuracy: how close last plan came to the current read.
  const planned = 78;
  const gap = Math.round((overall - planned) * 10) / 10;

  const atRisk = matches.filter((m) => m.status !== "Matched").length;

  const signals: DigestSignal[] = [
    {
      id: "risk",
      kind: "Top risk",
      headline: `${worst.grade} utilisation bottoms out at ${worst.pct}% in ${worst.label}`,
      detail: `${atRisk} of ${matches.length} pipeline pursuits still carry an unfilled role, and ${holds.length} soft-holds expire inside the window. The dip is deep enough to show in the quarter if nothing moves.`,
      metric: `${worst.pct}% · ${worst.label}`,
      tone: "risk",
      action: "Review the capacity heatmap and pull bench candidates into the pursuits.",
    },
    {
      id: "opportunity",
      kind: "Top opportunity",
      headline: `${top.opportunity.name} at ${top.opportunity.client} is ${top.coveragePct}% staffable today`,
      detail: `Win probability ${top.opportunity.probabilityPct}%, expected start week ${top.opportunity.expectedStartWeek + 1}, estimated value SGD ${top.opportunity.estimatedValueSgd.toLocaleString("en-SG")}. Converting it would absorb a meaningful share of the bench.`,
      metric: `${top.opportunity.probabilityPct}% win`,
      tone: "opportunity",
      action: "Place soft-holds on the named candidates before the pursuit review.",
    },
    {
      id: "pyramid",
      kind: "Pyramid drift",
      headline: `${drift.grade} sits ${drift.deviationPct > 0 ? "above" : "below"} plan by ${Math.abs(drift.deviationPct)} percentage points`,
      detail: `Actual mix ${drift.sharePct}% against an approved plan of ${drift.planSharePct}%. ${drift.offPlan ? "That is outside the 10 point tolerance and needs a recruitment or promotion response." : "Inside tolerance, but worth watching."}`,
      metric: `${drift.deviationPct > 0 ? "+" : ""}${drift.deviationPct}pp`,
      tone: drift.offPlan ? "risk" : "neutral",
      action: "Take the mix to the people committee with the pyramid chart.",
    },
    {
      id: "bench",
      kind: "Bench trend",
      headline: `${bench.length} people on bench now, ${benchLater.length} over a six-week view`,
      detail: `${benchDelta >= 0 ? "Bench is building" : "Bench is clearing"} by ${Math.abs(benchDelta)} people as current work rolls off. Largest exposure: ${bench
        .slice(0, 3)
        .map((b) => `${b.practitioner.name} (${b.unallocatedDays}d)`)
        .join(", ")}.`,
      metric: `${benchDelta >= 0 ? "+" : ""}${benchDelta} people`,
      tone: benchDelta > 0 ? "risk" : "opportunity",
      action: "Endorse the Atlas bench proposals for the top three names.",
    },
    {
      id: "forecast",
      kind: "Forecast accuracy",
      headline: `Actual utilisation is ${Math.abs(gap)} points ${gap >= 0 ? "above" : "below"} the ${planned}% plan`,
      detail: `Rolling 13-week actual is ${overall}%. Pipeline conversion has been the main source of variance; ${opportunities.filter((opportunity) => opportunity.country === "Singapore").length} pursuits are live and ${approvals.filter((a) => a.status === "pending").length} decisions sit unanswered in the inbox.`,
      metric: `${gap >= 0 ? "+" : ""}${gap}pp vs plan`,
      tone: Math.abs(gap) > 5 ? "risk" : "neutral",
      action: "Re-baseline the forecast against the latest win probabilities.",
    },
  ];

  return {
    weekLabel: weeks[0]!.label,
    generatedAt: new Date().toISOString(),
    summary: `Utilisation is running at ${overall}% across the 13-week window with ${bench.length} people on bench and ${holds.length} soft-holds live. ${atRisk} pursuits still have roles the practice cannot cover today.`,
    signals,
  };
}

export function digestAsTeamsMessage(digest: WeeklyDigest): string {
  const lines = [
    `**Atlas Resourcing — weekly digest (${digest.weekLabel})**`,
    "",
    digest.summary,
    "",
    ...digest.signals.map((s) => `**${s.kind}** — ${s.headline}\n_${s.action}_`),
    "",
    "_Generated by Atlas from seeded demo data. Simulation and signals only, not a commitment._",
  ];
  return lines.join("\n");
}

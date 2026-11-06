import { getProfile } from "./profile";
import { allocations, engagements, independenceFlags, practitioners } from "./seed";
import { getAllocatedPercent, isOnLeave } from "./selectors";
import type { ResourceRequest } from "./request";
import { GRADES, type Clearance, type Grade, type Practitioner } from "./types";
import { getApWorkforce } from './ap-workforce';
import { requestCost } from './change-requests';
import { standardRate } from './commercial';

const CLEARANCE_RANK: Record<Clearance, number> = { None: 0, Baseline: 1, Secret: 2 };

/** Indicative day rates in SGD, used for the cost-to-project explanation. */
export const DAY_RATE: Record<Grade, number> = {
  Analyst: 900,
  Consultant: 1250,
  "Senior Consultant": 1650,
  Manager: 2200,
  "Senior Manager": 2900,
  Director: 3800,
};

export interface FitFactor {
  label: string;
  /** 0-100 strength of this factor, shown as a bar, never as a total score. */
  value: number;
  detail: string;
}

export interface ShortlistCandidate {
  sourceTeam?: boolean;
  pastProjects?: string[];
  practitioner: Practitioner;
  rank: number;
  factors: FitFactor[];
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  availabilityPct: number;
  costToProject: number;
  priorClientWork: boolean;
  weeksFree: number;
}

export interface FilteredOut {
  practitioner: Practitioner;
  reason: string;
  category: "Independence" | "Clearance" | "Availability" | "Leave";
}

export interface ShortlistResult {
  outsideTeamCount?: number;
  sourceTeamCount?: number;
  request: ResourceRequest;
  candidates: ShortlistCandidate[];
  filteredOut: FilteredOut[];
  evaluatedCount: number;
  rankedCount: number;
}

function windowWeeks(req: ResourceRequest): number[] {
  const out: number[] = [];
  for (let w = req.startWeek; w <= req.endWeek; w += 1) out.push(w);
  return out.length ? out : [req.startWeek];
}

function independenceBlock(p: Practitioner, client: string) {
  return independenceFlags.find(
    (f) => f.practitionerId === p.id && f.client === client && f.status === "red",
  );
}

function priorWork(p: Practitioner, client: string): boolean {
  return allocations.some((a) => {
    if (a.practitionerId !== p.id) return false;
    const e = engagements.find((en) => en.id === a.engagementId);
    return e?.client === client;
  });
}

export function inSourceTeam(p:Practitioner,ids:readonly string[]){return ids.some(id=>[p.offeringPortfolioId,p.offeringId,p.subOfferingId].includes(id));}
export function buildShortlist(req: ResourceRequest, options?: { roster?: readonly Practitioner[]; load?: (p: Practitioner, week: number) => number; includeOtherTeams?:boolean }): ShortlistResult {
  const wks = windowWeeks(req);
  const candidates: ShortlistCandidate[] = [];
  const filteredOut: FilteredOut[] = [];
  const clientEngagement = engagements.find((e) => req.engagementId?e.id===req.engagementId:e.client === req.client);
  let evaluatedCount = 0;

  const scored: Array<{ c: ShortlistCandidate; score: number }> = [];

  const sourceIds=req.sourceTeamIds??[];
  (options?.roster ?? (sourceIds.length?getApWorkforce().filter(p=>p.country===(clientEngagement?.country??'Singapore')):practitioners.filter((p) => p.country === "Singapore"))).forEach((p) => {
    const gradeGap = GRADES.indexOf(p.grade) - GRADES.indexOf(req.grade);
    const matchedSkills = req.skills.filter((s) => p.skills.includes(s));
    const missingSkills = req.skills.filter((s) => !p.skills.includes(s));

    // Only consider a sensible pool: right-ish grade and some relevance.
    const relevant =
      p.capability === req.capability || matchedSkills.length > 0;
    const withinRange=req.gradeMax?GRADES.indexOf(p.grade)>=GRADES.indexOf(req.grade)&&GRADES.indexOf(p.grade)<=GRADES.indexOf(req.gradeMax):gradeGap>=-1&&gradeGap<=1;
    const sourceTeam=sourceIds.length>0&&inSourceTeam(p,sourceIds);
    if ((!relevant&&!sourceTeam&&!req.projectExperience) || !withinRange||p.status==='left') return;
    const prof = getProfile(p.id);
    if (!prof) return;
    const experienceProjects=req.projectExperience?prof.projectHistory.filter(h=>h.engagementName.toLowerCase().includes(req.projectExperience?.toLowerCase()??'')||h.skillsUsed.includes(req.projectExperience??'')):[];
    if(req.projectExperience&&!experienceProjects.length)return;
    evaluatedCount += 1;

    const block = independenceBlock(p, req.client);
    if (block) {
      filteredOut.push({
        practitioner: p,
        category: "Independence",
        reason: `Independence conflict on ${req.client} — ${block.reason}. Cannot be proposed.`,
      });
      return;
    }

    if (CLEARANCE_RANK[p.clearance] < CLEARANCE_RANK[req.clearance]) {
      filteredOut.push({
        practitioner: p,
        category: "Clearance",
        reason: "Does not meet clearance requirement.",
      });
      return;
    }

    const leaveWeeks = wks.filter((w) => isOnLeave(p, w)).length;
    if (leaveWeeks > wks.length / 2) {
      filteredOut.push({
        practitioner: p,
        category: "Leave",
        reason: `On leave for ${leaveWeeks} of the ${wks.length} requested weeks.`,
      });
      return;
    }

    const loads = wks.map((w) => options?.load ? options.load(p,w) : getAllocatedPercent(p.id, w));
    const avgLoad = loads.reduce((s, v) => s + v, 0) / loads.length;
    const freeCapacity = Math.max(0, 100 - avgLoad);
    const weeksFree = loads.filter((l) => 100 - l >= req.effortPct).length;

    if (freeCapacity < req.effortPct * 0.4) {
      filteredOut.push({
        practitioner: p,
        category: "Availability",
        reason: `Committed at ${Math.round(avgLoad)}% across the window — not enough room for a ${req.effortPct}% request.`,
      });
      return;
    }

    const skillsPct = req.skills.length
      ? Math.round((matchedSkills.length / req.skills.length) * 100)
      : p.capability === req.capability
        ? 70
        : 45;

    const hasPrior = priorWork(p, req.client);
    const sameIndustry = clientEngagement ? p.industry === clientEngagement.industry : false;
    const clientPct = hasPrior ? 95 : sameIndustry ? 65 : 30;

    const availabilityPct = Math.round(
      Math.min(100, (weeksFree / wks.length) * 70 + (freeCapacity / 100) * 30),
    );

    const rate = req.gradeMax||sourceIds.length?standardRate(p).costRate*8:DAY_RATE[p.grade];
    const requestRate = req.gradeMax||sourceIds.length?standardRate({...p,levelBand:req.grade}).costRate*8:DAY_RATE[req.grade];
    const days = wks.length * 5 * (req.effortPct / 100);
    const costToProject = req.gradeMax||sourceIds.length?Math.round(requestCost(req,p).cost):Math.round(rate * days);
    const costPct = Math.round(
      Math.max(10, Math.min(100, 100 - ((rate - requestRate) / requestRate) * 120)),
    );

    // Project experience: past projects in the client's industry or using requested skills.
    const targetIndustry = clientEngagement?.industry ?? p.industry;
    const relevantProjects = prof.projectHistory.filter(
      (h) => h.industry === targetIndustry || h.skillsUsed.some((x) => req.skills.includes(x)),
    );
    const projectPct = Math.min(100, 20 + relevantProjects.length * 20);
    // Interest alignment: only used when the person shares interests with staffing.
    const shared = prof.interests?.shareWithStaffing ?? false;
    const interestHits = shared
      ? [
          prof.interests?.preferredIndustries.includes(targetIndustry) ? "industry" : "",
          req.skills.some((x) => prof.interests?.skillsToGrow.includes(x)) ? "skills to grow" : "",
        ].filter(Boolean)
      : [];
    const interestPct = shared ? 40 + interestHits.length * 30 : 50;

    const first = p.name.split(" ")[0]!;
    const summary = [
      req.skills.length
        ? matchedSkills.length === req.skills.length
          ? `Has every skill asked for (${matchedSkills.join(", ")}).`
          : matchedSkills.length
            ? `Covers ${matchedSkills.join(", ")}; would need support on ${missingSkills.join(", ")}.`
            : `No direct match on the named skills, but works in ${p.capability}.`
        : `Works in ${p.capability}, which matches the request.`,
      hasPrior
        ? `Has worked on ${req.client} before, so no ramp-up on the client's ways of working.`
        : sameIndustry
          ? `No prior ${req.client} work, but has ${p.industry} sector experience.`
          : `New to ${req.client} and to the sector — expect a short ramp-up.`,
      weeksFree === wks.length
        ? `Free at the requested ${req.effortPct}% for all ${wks.length} weeks.`
        : `Free at the requested level for ${weeksFree} of ${wks.length} weeks; currently at ${Math.round(avgLoad)}% on average.`,
      `${p.grade} rate puts the cost to the project at about S$${costToProject.toLocaleString("en-SG")}${
        gradeGap === 0 ? ", in line with the grade requested" : gradeGap > 0 ? ", above the grade requested" : ", below the grade requested"
      }.`,
      leaveWeeks ? `${first} is on leave for ${leaveWeeks} week(s) inside the window.` : "",
      req.projectExperience?`${req.projectExperience} project experience: ${experienceProjects.map(h=>h.engagementName).join('; ')}.`:'',
    ]
      .filter(Boolean)
      .join(" ");

    const candidate: ShortlistCandidate = {
      sourceTeam,
      pastProjects:experienceProjects.map(h=>`${h.engagementName} · ${h.client} · ${h.start} – ${h.end}`),
      practitioner: p,
      rank: 0,
      matchedSkills,
      missingSkills,
      availabilityPct,
      costToProject,
      priorClientWork: hasPrior,
      weeksFree,
      summary,
      factors: [
        {
          label: "Skills matched",
          value: skillsPct,
          detail: req.skills.length
            ? `${matchedSkills.length} of ${req.skills.length} requested skills`
            : `Capability match: ${p.capability}`,
        },
        {
          label: "Prior client experience",
          value: clientPct,
          detail: hasPrior
            ? `Previously staffed on ${req.client}`
            : sameIndustry
              ? `${p.industry} sector experience`
              : "No prior work with this client",
        },
        {
          label: "Availability confidence",
          value: availabilityPct,
          detail: `${weeksFree}/${wks.length} weeks clear at ${req.effortPct}%`,
        },
        {
          label: "Project experience",
          value: projectPct,
          detail: `${relevantProjects.length} past project(s) in ${targetIndustry} or using the requested skills`,
        },
        {
          label: "Interest alignment",
          value: interestPct,
          detail: !shared
            ? "Interests not shared with staffing — neutral"
            : interestHits.length
              ? `Matches stated ${interestHits.join(" and ")}`
              : "No overlap with stated interests",
        },
        {
          label: "Cost to project",
          value: costPct,
          detail: `S$${rate.toLocaleString("en-SG")}/day · S$${costToProject.toLocaleString("en-SG")} total`,
        },
      ],
    };

    const score =
      skillsPct * 0.3 + clientPct * 0.15 + availabilityPct * 0.25 + costPct * 0.1 + projectPct * 0.12 + interestPct * 0.08;
    scored.push({ c: candidate, score });
  });

  const sourceTeamCount=scored.filter(s=>s.c.sourceTeam).length;
  const outsideTeamCount=sourceIds.length?scored.length-sourceTeamCount:0;
  scored
    .filter(s=>!sourceIds.length||options?.includeOtherTeams||s.c.sourceTeam)
    .sort((a, b) => Number(b.c.sourceTeam)-Number(a.c.sourceTeam)||b.score - a.score)
    .slice(0, 5)
    .forEach((s, i) => {
      s.c.rank = i + 1;
      candidates.push(s.c);
    });

  // Keep the filtered-out list readable: independence first, then a few others.
  const ordered = [
    ...filteredOut.filter((f) => f.category === "Independence"),
    ...filteredOut.filter((f) => f.category !== "Independence"),
  ].slice(0, 6);

  return { request: req, candidates, filteredOut: ordered, evaluatedCount, rankedCount: scored.length,sourceTeamCount,outsideTeamCount };
}

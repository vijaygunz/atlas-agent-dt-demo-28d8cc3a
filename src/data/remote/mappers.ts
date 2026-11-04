import type {
  Allocation,
  Approval,
  AuditEvent,
  Capability,
  Clearance,
  Country,
  CrossBorderSecondment,
  Engagement,
  Grade,
  IndependenceFlag,
  Industry,
  LeavePeriod,
  Location,
  Opportunity,
  Practitioner,
  Product,
  RequiredRole,
  SkillSet,
} from "../types";
import type { WeeklySnapshot } from "../history";
import { enrichOpportunity, enrichPractitioner } from "../rm-fields";
import { weekMetadata } from '../calendar';

/* ------------------------------------------------------------ practitioners */

export function practitionerToRow(p: Practitioner) {
  return {
    id: p.id,
    name: p.name,
    grade: p.grade,
    capability: p.capability,
    industry: p.industry,
    location: p.location,
    country: p.country,
    skill_set: p.skillSet,
    product: p.product,
    skills: p.skills,
    clearance: p.clearance,
    on_leave: p.onLeave,
    notice_period: p.noticePeriod,
    career_coach: p.careerCoach,
    practice_manager: p.practiceManager,
  };
}

export function rowToPractitioner(r: Record<string, unknown>): Practitioner {
  return enrichPractitioner({
    id: r['id'] as string,
    name: r['name'] as string,
    grade: r['grade'] as Grade,
    capability: r['capability'] as Capability,
    industry: r['industry'] as Industry,
    location: r['location'] as Location,
    country: (r['country'] as Country | null) ?? "Singapore",
    skillSet: r['skill_set'] as SkillSet,
    product: r['product'] as Product,
    skills: (r['skills'] as string[]) ?? [],
    clearance: r['clearance'] as Clearance,
    onLeave: (r['on_leave'] as LeavePeriod[]) ?? [],
    noticePeriod: Boolean(r['notice_period']),
    careerCoach: r['career_coach'] as string,
    practiceManager: r['practice_manager'] as string,
    resourceManager: "",
    travelPreference: "" as Practitioner["travelPreference"],
    workPreference: "" as Practitioner["workPreference"],
    industryPreference: "" as Practitioner["industryPreference"],
    businessUnit: "",
    portfolio: "",
    offering: "",
    certs: undefined as unknown as string[],
    languageSkills: undefined as unknown as string[],
    pod: undefined as unknown as string | null,
    baseFTE: undefined as unknown as 1 | 0.8 | 0.6,
    performanceRating: undefined as unknown as Practitioner["performanceRating"],
    homeCountry: "",
    city: "",
    timezone: "",
    willingToTravel: undefined as unknown as boolean,
  });
}

/* -------------------------------------------------------------- engagements */

export function engagementToRow(e: Engagement) {
  return {
    id: e.id,
    name: e.name,
    client: e.client,
    industry: e.industry,
    capability: e.capability,
    country: e.country,
    start_date: e.startDate,
    end_date: e.endDate,
    sold_margin_pct: e.soldMarginPct,
    margin_floor_pct: e.marginFloorPct,
    partner: e.partner,
    project_manager: e.projectManager,
    client_constraints: e.clientConstraints,
  };
}

export function rowToEngagement(r: Record<string, unknown>): Engagement {
  return {
    id: r['id'] as string,
    name: r['name'] as string,
    client: r['client'] as string,
    industry: r['industry'] as Industry,
    capability: r['capability'] as Capability,
    country: (r['country'] as Country | null) ?? "Singapore",
    startDate: r['start_date'] as string,
    endDate: r['end_date'] as string,
    soldMarginPct: Number(r['sold_margin_pct']),
    marginFloorPct: Number(r['margin_floor_pct']),
    partner: r['partner'] as string,
    projectManager: r['project_manager'] as string,
    clientConstraints: r['client_constraints'] as Engagement["clientConstraints"],
  };
}

/* -------------------------------------------------------------- allocations */

export function allocationToRow(a: Allocation) {
  return {
    id: a.id,
    practitioner_id: a.practitionerId,
    engagement_id: a.engagementId,
    start_week: a.startWeek,
    end_week: a.endWeek,
    percent: a.percent,
    status: a.status,
    hold_expires_at: a.holdExpiresAt ?? null,
  };
}

export function rowToAllocation(r: Record<string, unknown>): Allocation {
  return {
    id: r['id'] as string,
    practitionerId: r['practitioner_id'] as string,
    engagementId: r['engagement_id'] as string,
    startWeek: Number(r['start_week']),
    endWeek: Number(r['end_week']),
    percent: Number(r['percent']),
    status: r['status'] as Allocation["status"],
    holdExpiresAt: (r['hold_expires_at'] as string | null) ?? undefined,
  };
}

/* ------------------------------------------------------------ opportunities */

export function opportunityToRow(o: Opportunity) {
  return {
    id: o.id,
    name: o.name,
    client: o.client,
    industry: o.industry,
    capability: o.capability,
    country: o.country,
    probability_pct: o.probabilityPct,
    expected_start_week: o.expectedStartWeek,
    duration_weeks: o.durationWeeks,
    estimated_value_sgd: o.estimatedValueSgd,
    partner: o.partner,
    required_roles: o.requiredRoles,
  };
}

export function rowToOpportunity(r: Record<string, unknown>): Opportunity {
  return enrichOpportunity({
    id: r['id'] as string,
    name: r['name'] as string,
    client: r['client'] as string,
    industry: r['industry'] as Industry,
    capability: r['capability'] as Capability,
    country: (r['country'] as Country | null) ?? "Singapore",
    probabilityPct: Number(r['probability_pct']),
    expectedStartWeek: Number(r['expected_start_week']),
    durationWeeks: Number(r['duration_weeks']),
    estimatedValueSgd: Number(r['estimated_value_sgd']),
    partner: r['partner'] as string,
    requiredRoles: (r['required_roles'] as RequiredRole[]) ?? [],
    pipelineStage: "" as Opportunity["pipelineStage"],
  });
}

/* ---------------------------------------------------- cross-border mobility */

export function secondmentToRow(s: CrossBorderSecondment) {
  return {
    id: s.id,
    practitioner_id: s.practitionerId,
    from_country: s.fromCountry,
    to_country: s.toCountry,
    start_week: s.startWeek,
    end_week: s.endWeek,
    status: s.status,
  };
}

export function rowToSecondment(r: Record<string, unknown>): CrossBorderSecondment {
  return {
    id: r['id'] as string,
    practitionerId: r['practitioner_id'] as string,
    fromCountry: r['from_country'] as Country,
    toCountry: r['to_country'] as Country,
    startWeek: Number(r['start_week']),
    endWeek: Number(r['end_week']),
    status: r['status'] as CrossBorderSecondment["status"],
  };
}

/* -------------------------------------------------------- independence flag */

export function independenceId(f: IndependenceFlag): string {
  return `${f.practitionerId}::${f.client}`;
}

export function independenceToRow(f: IndependenceFlag) {
  return {
    id: independenceId(f),
    practitioner_id: f.practitionerId,
    client: f.client,
    status: f.status,
    reason: f.reason,
  };
}

export function rowToIndependence(r: Record<string, unknown>): IndependenceFlag {
  return {
    practitionerId: r['practitioner_id'] as string,
    client: r['client'] as string,
    status: r['status'] as IndependenceFlag["status"],
    reason: r['reason'] as string,
  };
}

/* ---------------------------------------------------------------- approvals */

export function approvalToRow(a: Approval) {
  return {
    id: a.id,
    type: a.type,
    subject: a.subject,
    proposed_by: a.proposedBy,
    rationale: a.rationale,
    status: a.status,
    decision_rationale: a.decisionRationale ?? null,
    decided_by: a.decidedBy ?? null,
    created_at: a.createdAt,
    decided_at: a.decidedAt ?? null,
  };
}

export function rowToApproval(r: Record<string, unknown>): Approval {
  return {
    id: r['id'] as string,
    type: r['type'] as Approval["type"],
    subject: r['subject'] as string,
    proposedBy: r['proposed_by'] as string,
    rationale: r['rationale'] as string,
    status: r['status'] as Approval["status"],
    decisionRationale: (r['decision_rationale'] as string | null) ?? undefined,
    decidedBy: (r['decided_by'] as string | null) ?? undefined,
    createdAt: r['created_at'] as string,
    decidedAt: (r['decided_at'] as string | null) ?? undefined,
  };
}

/* ------------------------------------------------------------ audit events */

export function auditToRow(e: AuditEvent) {
  return {
    id: e.id,
    timestamp: e.timestamp,
    agent: e.agent,
    action: e.action,
    data_accessed: e.dataAccessed,
    outcome: e.outcome,
    human_override: e.humanOverride,
  };
}

export function rowToAudit(r: Record<string, unknown>): AuditEvent {
  return {
    id: r['id'] as string,
    timestamp: r['timestamp'] as string,
    agent: r['agent'] as string,
    action: r['action'] as string,
    dataAccessed: (r['data_accessed'] as string[]) ?? [],
    outcome: r['outcome'] as string,
    humanOverride: Boolean(r['human_override']),
  };
}

/* -------------------------------------------------------- weekly snapshots */

export function snapshotToRow(s: WeeklySnapshot) {
  return {
    week_start: s.weekStart,
    country: s.country,
    year: s.year,
    quarter: s.quarter,
    month: s.month,
    month_label: s.monthLabel,
    iso_week_label: s.isoWeekLabel,
    forecast: s.forecast,
    utilisation_pct: s.utilisationPct,
    bench_days_total: s.benchDaysTotal,
    chargeability_pct: s.chargeabilityPct,
    avg_time_to_staff_days: s.avgTimeToStaffDays,
    pyramid_deviation_pct: s.pyramidDeviationPct,
    avg_projected_margin_pct: s.avgProjectedMarginPct,
    approvals: s.approvals,
    approvals_count: s.approvalsCount,
    independence_breaches: s.independenceBreaches,
  };
}

export function rowToSnapshot(r: Record<string, unknown>): WeeklySnapshot {
  return {
    weekStart: r['week_start'] as string,
    ...weekMetadata(new Date(`${r['week_start']}T00:00:00Z`)),
    country: (r['country'] as string) ?? "Singapore",
    year: Number(r['year']),
    quarter: Number(r['quarter']) as WeeklySnapshot["quarter"],
    month: Number(r['month']),
    monthLabel: r['month_label'] as string,
    isoWeekLabel: r['iso_week_label'] as string,
    forecast: Boolean(r['forecast']),
    utilisationPct: Number(r['utilisation_pct']),
    benchDaysTotal: Number(r['bench_days_total']),
    chargeabilityPct: Number(r['chargeability_pct']),
    avgTimeToStaffDays: Number(r['avg_time_to_staff_days']),
    pyramidDeviationPct: Number(r['pyramid_deviation_pct']),
    avgProjectedMarginPct: Number(r['avg_projected_margin_pct']),
    approvals: r['approvals'] as WeeklySnapshot["approvals"],
    approvalsCount: Number(r['approvals_count']),
    independenceBreaches: Number(r['independence_breaches']),
  };
}

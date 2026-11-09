import { canSeeFieldLabel, roleForId } from './admin-policy';
import { meetsClearance } from "./clearance";
import { auditEvents, engagements, practitioners } from "./seed";
import type { Country } from "./types";
import { displayBookingLabel } from "./role-labels";

export type AuditPersona = "Practice Manager" | "Project Manager" | "Regional Managing Partner";

export const RETENTION_NOTICE = "Retained for 7 years";

/** Fields that are masked unless the persona is cleared to see them. */
export const SENSITIVE_FIELDS = [
  "Performance rating",
  "Compensation band",
  "Visa status",
  "Notice period",
  "Leaving date",
] as const;

export type SensitiveField = (typeof SENSITIVE_FIELDS)[number];

/** Offering and regional leadership personas are cleared for restricted people data. */
export function canSeeSensitive(persona: AuditPersona): boolean {
  const role = persona === "Practice Manager" ? roleForId("practice-manager") : persona === "Regional Managing Partner" ? roleForId("regional-managing-partner") : roleForId("project-manager");
  return SENSITIVE_FIELDS.some(label => canSeeFieldLabel(label, role));
}
export function canSeeSensitiveField(label: string, persona: AuditPersona): boolean {
  const role = persona === "Practice Manager" ? roleForId("practice-manager") : persona === "Regional Managing Partner" ? roleForId("regional-managing-partner") : roleForId("project-manager");
  return canSeeFieldLabel(label, role);
}

export const ACTION_TYPES = [
  "Proposed allocation",
  "Scanned bench availability",
  "Checked independence",
  "Recalculated engagement margin",
  "Expired soft-booked",
  "Negotiated release",
  "Recorded human decision",
] as const;

export interface ToolCall {
  name: string;
  detail: string;
  durationMs: number;
}

export interface DataField {
  label: string;
  value: string;
  sensitive: boolean;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  agent: string;
  action: string;
  subject: string;
  practitionerId?: string;
  summary: string;
  toolCalls: ToolCall[];
  dataFields: DataField[];
  outcome: string;
  humanOverride: boolean;
  overrideBy?: string | undefined;
  overrideRationale?: string | undefined;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const RATINGS = ["Exceeds", "Strong", "Meets", "Developing"];
const BANDS = ["SG-3 band B", "SG-4 band A", "SG-5 band C", "SG-6 band B"];
const VISAS = ["Citizen", "Permanent resident", "Employment Pass", "S Pass"];
const OVERRIDERS = [
  "Priya Raman (Offering Lead)",
  "Daniel Koh (Client Partner)",
  "Mei Ling Tan (Offering Lead)",
];

function idFrom(list: string[], prefix: string): string | undefined {
  return list.find((d) => d.startsWith(prefix))?.slice(prefix.length);
}

function enrich(event: (typeof auditEvents)[number], index: number, country?: Country): AuditEntry {
  const h = hash(event.id + event.agent);
  const pid = idFrom(event.dataAccessed, "practitioner:");
  const eid = idFrom(event.dataAccessed, "engagement:");
  const people = country ? practitioners.filter((person) => person.country === country) : practitioners;
  const work = country ? engagements.filter((engagement) => engagement.country === country) : engagements;
  const p = practitioners.find((x) => x.id === pid) ?? people[h % people.length]!;
  const e = engagements.find((x) => x.id === eid) ?? work[h % work.length]!;

  const visibleAction = displayBookingLabel(event.action);
  const summary = ((): string => {
    switch (visibleAction) {
      case "Proposed allocation":
        return `${p.name} came out ahead because their ${p.capability} skills line up with what ${e.client} asked for, they have room in their diary across the requested weeks, and the engagement stays above its ${e.marginFloorPct}% margin floor. The proposal went to a human rather than being actioned.`;
      case "Scanned bench availability":
        return `Swept the next three weeks for practitioners with more than five unallocated days, ranked them by how well they fit open pipeline roles, and drafted development or proposal work for the rest.`;
      case "Checked independence":
        return `Cross-checked ${p.name} against the independence register for ${e.client}. A conflict on record stops the match here — no approach is made and no data is shared with the requesting team.`;
      case "Recalculated engagement margin":
        return `Reworked the projected margin for ${e.name} after the proposed change and compared it with the ${e.soldMarginPct}% sold margin and the ${e.marginFloorPct}% Client Partner-approved floor.`;
      case "Expired soft-booked":
        return `A soft-booking for ${p.name} reached its five business-day limit with no confirmation, so it was released automatically and the capacity returned to the pool.`;
      default:
        return `Routine check against the seeded practice data for ${e.client}.`;
    }
  })();

  const toolCalls: ToolCall[] = [
    {
      name: "capacity.read",
      detail: `13-week utilisation window for ${p.grade} grade`,
      durationMs: 40 + (h % 180),
    },
    {
      name: "independence.check",
      detail: `${p.name} against ${e.client}`,
      durationMs: 25 + ((h >> 3) % 120),
    },
    {
      name: event.action === "Recalculated engagement margin" ? "margin.project" : "match.rank",
      detail:
        event.action === "Recalculated engagement margin"
          ? `Projected margin vs ${e.marginFloorPct}% floor`
          : `Ranked ${5 + (h % 9)} candidates on skills, availability and cost`,
      durationMs: 80 + ((h >> 6) % 240),
    },
  ];

  const dataFields: DataField[] = [
    ...(idFrom(event.dataAccessed, 'Language: ') ? [{ label: 'Language', value: idFrom(event.dataAccessed, 'Language: ') ?? 'en', sensitive: false }] : []),
    { label: "Practitioner", value: /^P-\d+$/.test(p.id) ? `${p.name} (${p.id})` : p.name, sensitive: false },
    { label: "Grade", value: p.grade, sensitive: false },
    { label: "Capability", value: p.capability, sensitive: false },
    { label: "Skills", value: p.skills.join(", "), sensitive: false },
    { label: "Clearance check", value: meetsClearance(p.clearance, e.clientConstraints.clearance) ? "Performed — meets requirement" : "Performed — does not meet requirement", sensitive: false },
    { label: "Engagement", value: `${e.client} — ${e.name}`, sensitive: false },
    { label: "Utilisation window", value: "Rolling 13 weeks", sensitive: false },
    { label: "Performance rating", value: p.performanceRating ?? RATINGS[h % RATINGS.length]!, sensitive: true },
    { label: "Compensation band", value: BANDS[(h >> 2) % BANDS.length]!, sensitive: true },
    { label: "Visa status", value: VISAS[(h >> 4) % VISAS.length]!, sensitive: true },
    {
      label: "Notice period",
      value: p.noticePeriod ? "Serving notice" : "Not serving notice",
      sensitive: true,
    },
  ];

  const entry: AuditEntry = {
    id: event.id,
    timestamp: event.timestamp,
    agent: event.agent,
    action: visibleAction,
    // Seeded events carry a story subject. Live events (plain-English parsing,
    // scenario explanations, session decisions) reference no specific person or
    // client, so we must not attach an unrelated name to them.
    subject: (ACTION_TYPES as readonly string[]).includes(event.action)
      ? `${p.name} → ${e.client}`
      : (idFrom(event.dataAccessed, "client:") ?? "Practice-wide"),

    ...(((ACTION_TYPES as readonly string[]).includes(event.action) ? p.id : idFrom(event.dataAccessed, "practitioner:")) ? { practitionerId: ((ACTION_TYPES as readonly string[]).includes(event.action) ? p.id : idFrom(event.dataAccessed, "practitioner:"))! } : {}),
    summary,
    toolCalls,
    dataFields,
    outcome: displayBookingLabel(event.outcome),
    humanOverride: isRealOverride(event),
  };
  if (entry.humanOverride) {
    const seeded = (ACTION_TYPES as readonly string[]).includes(event.action);
    entry.overrideBy = seeded ? OVERRIDERS[(h + index) % OVERRIDERS.length]! : event.agent;
    entry.overrideRationale =
      "Human reviewer changed the proposal to protect a client commitment and recorded the reason on the approval.";
  }
  return entry;
}

/** A person overriding an agent proposal or a guardrail — not every human action. */
export function isRealOverride(event: { action: string; outcome: string; humanOverride: boolean }): boolean {
  if (!event.humanOverride) return false;
  if ((ACTION_TYPES as readonly string[]).includes(event.action)) return true;
  return /overrid|guardrail|reject|declin|modif|counter-?propos|exception|instead of (the )?(agent|atlas) proposal/i.test(`${event.action} ${event.outcome}`);
}

export function getAuditEntries(country?: Country): AuditEntry[] {
  return auditEvents
    .filter((event) => {
      if (!country) return true;
      const pid = idFrom(event.dataAccessed, "practitioner:");
      const eid = idFrom(event.dataAccessed, "engagement:");
      const person = pid ? practitioners.find((candidate) => candidate.id === pid) : undefined;
      const engagement = eid ? engagements.find((candidate) => candidate.id === eid) : undefined;
      return (!person || person.country === country) && (!engagement || engagement.country === country);
    })
    .map((e, i) => enrich(e, i, country))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function maskField(field: DataField, persona: AuditPersona): string {
  if (!field.sensitive || canSeeSensitiveField(field.label,persona)) return field.value;
  return "•••••• restricted";
}

/* ---------------------------------------------------- negotiation exchanges */

export type NegotiationSide = "Project orchestrator" | "Practice orchestrator";

export interface NegotiationMessage {
  side: NegotiationSide;
  speaker: string;
  text: string;
  at: string;
}

export interface NegotiationThread {
  id: string;
  topic: string;
  engagement: string;
  practitioner: string;
  startedAt: string;
  outcome: string;
  outcomeTone: "agreed" | "partial" | "declined";
  messages: NegotiationMessage[];
}

function isoAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

export function getNegotiationThreads(country?: Country): NegotiationThread[] {
  const work = country ? engagements.filter((engagement) => engagement.country === country) : engagements;
  const people = country ? practitioners.filter((person) => person.country === country) : practitioners;
  const seeds: Array<{
    topic: string;
    outcome: string;
    tone: NegotiationThread["outcomeTone"];
    lines: Array<[NegotiationSide, string]>;
    baseHours: number;
  }> = [
    {
      topic: "Senior Consultant for the data platform build",
      outcome: "Agreed — released at 60% from week 3, full time from week 5.",
      tone: "partial",
      baseHours: 6,
      lines: [
        ["Project orchestrator", "We need a Senior Consultant with Databricks depth for 10 weeks from week 3, four days a week on client site."],
        ["Practice orchestrator", "The closest fit is already committed to another client until week 5. I can offer them at 60% from week 3 and full time from week 5."],
        ["Project orchestrator", "That works if the ramp still hits the milestone. Can the first two weeks be covered by a Consultant alongside?"],
        ["Practice orchestrator", "Yes, and it keeps the pyramid closer to plan. I will approach the person through their Career Coach first — nothing goes to them directly."],
        ["Project orchestrator", "Accepted. Raising the soft-booked and sending the confirmation chain for approval."],
      ],
    },
    {
      topic: "Cleared Cyber lead for the statutory board programme",
      outcome: "Declined — no cleared practitioner is free inside the window.",
      tone: "declined",
      baseHours: 22,
      lines: [
        ["Project orchestrator", "The client has a clearance requirement and a named team. We need a Manager-grade Cyber lead from week 2."],
        ["Practice orchestrator", "Two cleared Managers exist. One is on the client's own account and blocked by the named-team clause, the other is on leave for three of the six weeks."],
        ["Project orchestrator", "Could we split the role across the two?"],
        ["Practice orchestrator", "The named-team clause rules that out without a contract variation. I am flagging it to the Client Partner instead of proposing a workaround."],
        ["Project orchestrator", "Understood. Logging the gap on the demand view and escalating to the Client Partner."],
      ],
    },
    {
      topic: "Early release of an Analyst for a pursuit team",
      outcome: "Agreed — released two weeks early, backfilled from the bench.",
      tone: "agreed",
      baseHours: 48,
      lines: [
        ["Project orchestrator", "Our pursuit needs an Analyst two weeks earlier than planned. Can the current engagement release them?"],
        ["Practice orchestrator", "Their engagement is winding down and a bench Analyst can pick up the remaining reporting pack. Margin stays above the floor either way."],
        ["Project orchestrator", "Good. Any development impact we should record?"],
        ["Practice orchestrator", "It improves it — the pursuit gives them proposal experience they have asked their Career Coach for."],
        ["Project orchestrator", "Agreed. Both moves are going to the approvals inbox together."],
      ],
    },
  ];

  return seeds.map((s, i) => ({
    id: `NEG-${String(i + 1).padStart(3, "0")}`,
    topic: s.topic,
    engagement: work[i % work.length]!.client,
    practitioner: people[(i * 17) % people.length]!.name,
    startedAt: isoAgo(s.baseHours + s.lines.length * 0.25),
    outcome: s.outcome,
    outcomeTone: s.tone,
    messages: s.lines.map(([side, text], j) => ({
      side,
      speaker: side === "Project orchestrator" ? "Atlas · project side" : "Atlas · practice side",
      text,
      at: isoAgo(s.baseHours - j * 0.2),
    })),
  }));
}

/* --------------------------------------------------------------------- csv */

function csvCell(v: string): string {
  return `"${v.replace(/"/g, '""')}"`;
}

export function auditToCsv(entries: AuditEntry[], persona: AuditPersona): string {
  const header = [
    "Event ID",
    "Timestamp",
    "Agent",
    "Action",
    "Subject",
    "Reasoning summary",
    "Tool calls",
    "Data accessed",
    "Outcome",
    "Human override",
    "Override by",
  ];
  const rows = entries.map((e) =>
    [
      e.id,
      e.timestamp,
      e.agent,
      e.action,
      e.subject,
      e.summary,
      e.toolCalls.map((t) => `${t.name} (${t.durationMs}ms)`).join("; "),
      e.dataFields.map((f) => `${f.label}: ${maskField(f, persona)}`).join("; "),
      e.outcome,
      e.humanOverride ? "Yes" : "No",
      e.overrideBy ?? "",
    ].map(csvCell).join(","),
  );
  return [header.map(csvCell).join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function agentNames(): string[] {
  return Array.from(new Set(auditEvents.map((e) => e.agent))).sort();
}

/** Restricted people fields for one practitioner, using the same value lists as the audit trail. */
export function sensitiveFieldsFor(p: { id: string; performanceRating?: string; noticePeriod: boolean; leavingDate?: string }): DataField[] {
  let h = 0;
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) % 100003;
  return [
    { label: "Performance rating", value: p.performanceRating ?? RATINGS[h % RATINGS.length]!, sensitive: true },
    { label: "Compensation band", value: BANDS[(h >> 2) % BANDS.length]!, sensitive: true },
    { label: "Visa status", value: VISAS[(h >> 4) % VISAS.length]!, sensitive: true },
    { label: "Notice period", value: p.noticePeriod ? "Serving notice" : "Not serving notice", sensitive: true },
    { label: "Leaving date", value: p.leavingDate ?? 'Not recorded', sensitive: true },
  ];
}

/**
 * Natural-language layer.
 *
 * Two features talk to a model: the plain-English request box and the
 * scenario question box. Everything numeric stays in deterministic
 * TypeScript — the model reads a sentence or phrases figures we computed.
 *
 * Nothing identifying leaves the browser: client and practitioner names are
 * replaced with tokens before the text is sent, and resolved again locally.
 */
import {
  explainScenarioAI,
  parseRequestAI,
  type AiParseFields,
  type ScenarioFacts,
} from "@/lib/nl.functions";

import { WINDOW_WEEKS, weeks } from "./calendar";
import { getLanguage, translateCopy } from '@/locales/i18n';
import { languageAuditField } from '@/lib/ai-language';
import { bumpAll } from "./remote/bus";
import {
  dateFromWeekIndex,
  parsePlainEnglish,
  weekIndexFromDate,
  type EffortProfile,
  type ParseResult,
} from "./request";
import { auditEvents, engagements, practitioners, SKILLS } from "./seed";
import { CAPABILITIES, GRADES, type Capability, type Clearance, type Grade } from "./types";
import type { ScenarioResult } from "./scenarios";

/** How long we wait for the model before quietly falling back. */
export const AI_TIMEOUT_MS = 12_000;

export interface NlOutcome<T> {
  value: T;
  usedAi: boolean;
  /** Set when the model could not be used and the basic logic ran instead. */
  fallbackNote?: string;
}

/* --------------------------------------------------------------- redaction */

function redact(text: string): string {
  let out = text;
  engagements.forEach((e, i) => {
    out = out.replace(new RegExp(escapeRegExp(e.client), "gi"), `CLIENT_${i + 1}`);
    out = out.replace(new RegExp(escapeRegExp(e.name), "gi"), `ENGAGEMENT_${i + 1}`);
  });
  practitioners.forEach((p) => {
    out = out.replace(new RegExp(`\\b${escapeRegExp(p.name)}\\b`, "gi"), "PERSON");
  });
  return out;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* ------------------------------------------------------------------- audit */

function logAi(action: string, outcome: string, fields: string[], language: string): void {
  auditEvents.push({
    id: `aud-nl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    agent: "NL Interface",
    action,
    dataAccessed: [...fields, languageAuditField(language)],
    outcome,
    humanOverride: false,
  });
  bumpAll();
}

/* ------------------------------------------------------------- timeout box */

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/* ------------------------------------------------ plain-English request box */

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Overlays model-read fields onto the deterministic parse, validating each. */
function applyAiFields(base: ParseResult, ai: AiParseFields, text: string): ParseResult {
  const draft = { ...base.draft };
  const notes: string[] = [];

  if (ai.grade && (GRADES as readonly string[]).includes(ai.grade)) draft.grade = ai.grade as Grade;
  if (ai.capability && (CAPABILITIES as readonly string[]).includes(ai.capability)) {
    draft.capability = ai.capability as Capability;
  }
  const skills = ai.skills.filter((s) => SKILLS.includes(s));
  if (skills.length) draft.skills = Array.from(new Set(skills));
  if (ai.clearance && ["None", "Baseline", "Secret"].includes(ai.clearance)) {
    draft.clearance = ai.clearance as Clearance;
  }
  if (typeof ai.onsiteDays === "number") draft.onsiteDays = clampInt(ai.onsiteDays, 0, 5);
  if (typeof ai.effortPct === "number") draft.effortPct = clampInt(ai.effortPct, 10, 100);
  if (ai.effortProfile && ["Steady", "Front-loaded", "Ramp-up", "Tapered"].includes(ai.effortProfile)) {
    draft.effortProfile = ai.effortProfile as EffortProfile;
  }
  if (ai.startDate && /^\d{4}-\d{2}-\d{2}$/.test(ai.startDate)) {
    draft.startWeek = weekIndexFromDate(ai.startDate);
  }
  const duration =
    typeof ai.durationWeeks === "number"
      ? clampInt(ai.durationWeeks, 1, WINDOW_WEEKS)
      : Math.max(1, base.draft.endWeek - base.draft.startWeek + 1);
  draft.endWeek = Math.min(WINDOW_WEEKS - 1, draft.startWeek + duration - 1);

  // Client is resolved locally — it is never sent to the model.
  const client = engagements.find((e) => text.toLowerCase().includes(e.client.toLowerCase()));
  draft.client = client
    ? client.client
    : (engagements.find((e) => e.capability === draft.capability) ?? engagements[0]!).client;

  draft.title = `${draft.grade}${draft.skills[0] ? ` · ${draft.skills[0]}` : ""} for ${draft.client}`;
  draft.source = "Plain English";
  draft.originalText = text;

  // Explicit uplift fields stay deterministic even when AI returns one grade.
  if(base.draft.gradeMax){draft.grade=base.draft.grade;draft.gradeMax=base.draft.gradeMax;}
  if(base.draft.sourceTeamIds){draft.sourceTeamIds=base.draft.sourceTeamIds;draft.capability=base.draft.capability;}
  if(base.draft.projectExperience)draft.projectExperience=base.draft.projectExperience;
  if(base.draft.changeRequestId)draft.changeRequestId=base.draft.changeRequestId;
  if(base.draft.engagementId)draft.engagementId=base.draft.engagementId;

  ai.notes.slice(0, 6).forEach((n) => notes.push(n.replace(/CLIENT_\d+/g,draft.client)));
  if(base.draft.sourceTeamIds||base.draft.gradeMax){draft.client=base.draft.client;draft.title=`${draft.grade}${draft.gradeMax?' to '+draft.gradeMax:''} for ${draft.client}`;}
  notes.push(`Start week beginning ${dateFromWeekIndex(draft.startWeek)}, ${duration} week(s).`);
  notes.push(
    client ? `Client matched locally to ${client.client}.` : `No client named — defaulted to ${draft.client}, please confirm.`,
  );

  return { draft, notes };
}

export async function parseRequestSmart(text: string): Promise<NlOutcome<ParseResult>> {
  const language = getLanguage();
  const base = parsePlainEnglish(text);
  try {
    const ai = await withTimeout(
      parseRequestAI({
        data: {
          text: redact(text),
          today: weeks[0]!.startDate,
          skills: [...SKILLS],
          language,
        },
      }),
      AI_TIMEOUT_MS,
    );
    const merged = applyAiFields(base, ai, text);
    logAi(
      "Read a plain-English resourcing request",
      `Structured draft returned — ${merged.draft.grade}, ${merged.draft.skills.length} skill tag(s)`,
      ["Request text (names removed)", "Skill catalogue", "13-week calendar"],
      language,
    );
    return { value: merged, usedAi: true };
  } catch (err) {
    logAi(
      "Read a plain-English resourcing request",
      `Model unavailable (${err instanceof Error ? err.message : "error"}) — basic matching used`,
      ["Request text (names removed)"],
      language,
    );
    return {
      value: base,
      usedAi: false,
      fallbackNote: "AI parsing unavailable — using basic matching",
    };
  }
}

/* -------------------------------------------------------------- scenarios */

function scenarioFacts(result: ScenarioResult): ScenarioFacts {
  return {
    opportunityId: result.opportunity.id,
    probabilityPct: result.opportunity.probabilityPct,
    durationWeeks: result.assumptions.durationWeeks,
    ramp: result.assumptions.ramp,
    effortPct: result.assumptions.effortPct,
    grades: [...result.assumptions.grades],
    beforeAvgPct: result.beforeAvgPct,
    afterAvgPct: result.afterAvgPct,
    peakAfterPct: result.peakAfterPct,
    peakWeekLabel: result.peakWeekLabel,
    extraFteAtPeak: result.extraFteAtPeak,
    unfillable: result.unfillable.map((u) => ({
      grade: u.grade,
      shortfall: u.shortfall,
      firstGapLabel: u.firstGapLabel,
      reason: u.reason,
    })),
  };
}

export async function explainScenarioSmart(
  result: ScenarioResult,
): Promise<NlOutcome<string>> {
  const language = getLanguage();
  try {
    const text = await withTimeout(
      explainScenarioAI({ data: { facts: scenarioFacts(result), language } }),
      AI_TIMEOUT_MS,
    );
    if (!text.trim()) throw new Error("empty response");
    logAi("Explained a simulated scenario", "Plain-language summary returned", [
      "Computed utilisation figures",
      "Role shortfalls (grade tags only)",
    ], language);
    return { value: text.trim(), usedAi: true };
  } catch (err) {
    logAi(
      "Explained a simulated scenario",
      `Model unavailable (${err instanceof Error ? err.message : "error"}) — computed narrative used`,
      ["Computed utilisation figures"],
      language,
    );
    return {
      value: String(translateCopy(result.narrative)),
      usedAi: false,
      fallbackNote: "AI summary unavailable — using the computed narrative",
    };
  }
}

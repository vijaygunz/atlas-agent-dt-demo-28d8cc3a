import { createServerFn } from "@tanstack/react-start";
import { aiLanguageInstructions } from './ai-language';

/**
 * The two natural-language entry points. Everything numeric stays in
 * deterministic TypeScript — the model only reads a sentence, or phrases
 * figures that were already computed.
 *
 * No names are sent: the caller redacts client and practitioner names before
 * these functions are reached.
 */

export interface AiParseFields {
  grade: string | null;
  capability: string | null;
  skills: string[];
  clearance: string | null;
  onsiteDays: number | null;
  startDate: string | null;
  durationWeeks: number | null;
  effortPct: number | null;
  effortProfile: string | null;
  notes: string[];
}

const PARSE_SCHEMA = {
  name: "resourcing_request",
  schema: {
    type: "object",
    additionalProperties: false,
    required: [
      "grade",
      "capability",
      "skills",
      "clearance",
      "onsiteDays",
      "startDate",
      "durationWeeks",
      "effortPct",
      "effortProfile",
      "notes",
    ],
    properties: {
      grade: {
        type: ["string", "null"],
        enum: [
          "Analyst",
          "Consultant",
          "Senior Consultant",
          "Manager",
          "Senior Manager",
          "Director",
          null,
        ],
      },
      capability: {
        type: ["string", "null"],
        enum: ["AI & Data", "Cyber", "Cloud", "Strategy", "Risk", "Finance Transformation", null],
      },
      skills: { type: "array", items: { type: "string" } },
      clearance: { type: ["string", "null"], enum: ["None", "Baseline", "Secret", null] },
      onsiteDays: { type: ["integer", "null"], minimum: 0, maximum: 5 },
      startDate: {
        type: ["string", "null"],
        description: "ISO date (YYYY-MM-DD) the work should start, or null if not stated",
      },
      durationWeeks: { type: ["integer", "null"], minimum: 1, maximum: 52 },
      effortPct: { type: ["integer", "null"], minimum: 10, maximum: 100 },
      effortProfile: {
        type: ["string", "null"],
        enum: ["Steady", "Front-loaded", "Ramp-up", "Tapered", null],
      },
      notes: {
        type: "array",
        items: { type: "string" },
        description: "Short plain-language notes on how each field was read",
      },
    },
  },
} as const;

export const parseRequestAI = createServerFn({ method: "POST" })
  .inputValidator((input: { text: string; today: string; skills: string[]; language?: string }) => input)
  .handler(async ({ data }): Promise<AiParseFields> => {
    const { callResponses } = await import("./ai-gateway.server");
    const raw = await callResponses({
      instructions: [
        "You read a multilingual resourcing request by a professional-services engagement partner and turn it into structured fields. Map translated role, grade and capability descriptions to the canonical schema enums; map translated skill descriptions to the supplied catalogue tags.",
        aiLanguageInstructions(data.language),
        "Return only fields the text supports; use null when something is not stated. Never guess a date that is not implied.",
        "Match skills to the supplied catalogue exactly, and return only catalogue values.",
        "Notes must be short, factual, and describe how you read the sentence.",
      ].join(" "),
      input: JSON.stringify({
        today: data.today,
        skillCatalogue: data.skills,
        requestText: data.text,
      }),
      schema: PARSE_SCHEMA as unknown as { name: string; schema: Record<string, unknown> },
    });
    return JSON.parse(raw) as AiParseFields;
  });

export interface ScenarioFacts {
  opportunityId: string;
  probabilityPct: number;
  durationWeeks: number;
  ramp: string;
  effortPct: number;
  grades: string[];
  beforeAvgPct: number;
  afterAvgPct: number;
  peakAfterPct: number;
  peakWeekLabel: string;
  extraFteAtPeak: number;
  unfillable: Array<{ grade: string; shortfall: number; firstGapLabel: string; reason: string }>;
}

export const explainScenarioAI = createServerFn({ method: "POST" })
  .inputValidator((input: { facts: ScenarioFacts; language?: string }) => input)
  .handler(async ({ data }): Promise<string> => {
    const { callResponses } = await import("./ai-gateway.server");
    return callResponses({
      instructions: [
        "You write one short paragraph (maximum 55 words) explaining a resourcing simulation to a practice leader.",
        "Use only the figures supplied — never invent, round differently, or add numbers.",
        "No names, no bullet points, no headings. Calm and factual.",
        aiLanguageInstructions(data.language),
        "Say clearly that this is a simulation, not a commitment.",
      ].join(" "),
      input: JSON.stringify(data.facts),
    });
  });

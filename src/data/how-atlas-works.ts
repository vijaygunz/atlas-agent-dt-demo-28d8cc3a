import { getNegotiationThreads } from "./audit";

export type AtlasAgentId =
  | "orchestrator"
  | "demand"
  | "supply"
  | "match"
  | "conflict"
  | "commercial"
  | "negotiation"
  | "notification"
  | "forecast";

export interface AtlasAgentDefinition {
  id: AtlasAgentId;
  label: string;
  description: string;
}

export interface AtlasWalkthroughStep {
  node: AtlasAgentId;
  narration: string;
}

export interface AtlasWalkthrough {
  id: string;
  label: string;
  outcome: string;
  steps: AtlasWalkthroughStep[];
}

export const atlasAgents: AtlasAgentDefinition[] = [
  { id: "demand", label: "Demand Intake", description: "Turns a resourcing need into a structured brief." },
  { id: "supply", label: "Supply Discovery", description: "Finds people with relevant skills and capacity." },
  { id: "match", label: "Match & Rank", description: "Ranks eligible candidates using the agreed fit factors." },
  { id: "conflict", label: "Conflict & Independence", description: "Stops proposals that breach independence or client rules." },
  { id: "commercial", label: "Commercial Optimisation", description: "Tests margin, grade mix and delivery economics." },
  { id: "negotiation", label: "Negotiation", description: "Works through timing, release and staffing trade-offs." },
  { id: "notification", label: "Notification", description: "Alerts the right people when a decision is needed." },
  { id: "forecast", label: "Forecast", description: "Projects future demand, capacity and utilisation pressure." },
];

export const orchestratorAgent: AtlasAgentDefinition = {
  id: "orchestrator",
  label: "Orchestrator",
  description: "Coordinates specialist agents and sends proposals to people for decisions.",
};

/**
 * These walkthroughs deliberately reuse the seeded negotiation threads.
 * They explain existing demo evidence and never create operational records.
 */
export function getAtlasWalkthroughs(): AtlasWalkthrough[] {
  const threads = getNegotiationThreads("Singapore");
  const dataPlatform = threads[0];
  const cyberLead = threads[1];
  const analystRelease = threads[2];

  if (!dataPlatform || !cyberLead || !analystRelease) return [];

  return [
    {
      id: dataPlatform.id,
      label: "Databricks staffing request",
      outcome: dataPlatform.outcome,
      steps: [
        { node: "demand", narration: dataPlatform.messages[0]?.text ?? dataPlatform.topic },
        { node: "supply", narration: dataPlatform.messages[1]?.text ?? dataPlatform.topic },
        { node: "commercial", narration: dataPlatform.messages[2]?.text ?? dataPlatform.topic },
        { node: "negotiation", narration: dataPlatform.messages[3]?.text ?? dataPlatform.topic },
        { node: "notification", narration: dataPlatform.messages[4]?.text ?? dataPlatform.outcome },
        { node: "notification", narration: dataPlatform.outcome },
      ],
    },
    {
      id: cyberLead.id,
      label: "Cleared Cyber lead",
      outcome: cyberLead.outcome,
      steps: [
        { node: "demand", narration: cyberLead.messages[0]?.text ?? cyberLead.topic },
        { node: "supply", narration: cyberLead.messages[1]?.text ?? cyberLead.topic },
        { node: "conflict", narration: cyberLead.messages[2]?.text ?? cyberLead.topic },
        { node: "commercial", narration: cyberLead.messages[3]?.text ?? cyberLead.topic },
        { node: "negotiation", narration: cyberLead.messages[4]?.text ?? cyberLead.outcome },
        { node: "notification", narration: cyberLead.outcome },
      ],
    },
    {
      id: analystRelease.id,
      label: "Early Analyst release",
      outcome: analystRelease.outcome,
      steps: [
        { node: "demand", narration: analystRelease.messages[0]?.text ?? analystRelease.topic },
        { node: "forecast", narration: analystRelease.messages[1]?.text ?? analystRelease.topic },
        { node: "commercial", narration: analystRelease.messages[2]?.text ?? analystRelease.topic },
        { node: "match", narration: analystRelease.messages[3]?.text ?? analystRelease.topic },
        { node: "negotiation", narration: analystRelease.messages[4]?.text ?? analystRelease.outcome },
        { node: "notification", narration: analystRelease.outcome },
      ],
    },
  ];
}
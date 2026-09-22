export type ReasoningTraceStatus = "passed" | "failed" | "neutral";

export interface ReasoningTraceStep {
  label: string;
  detail: string;
  status?: ReasoningTraceStatus;
}
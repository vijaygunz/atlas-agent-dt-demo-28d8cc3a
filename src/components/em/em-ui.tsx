import { cn } from "@/lib/utils";
import type { Rag } from "@/data/em";

const RAG_CLASS: Record<Rag, string> = {
  green: "bg-success",
  amber: "bg-warning",
  red: "bg-destructive",
};
const RAG_LABEL: Record<Rag, string> = { green: "Green", amber: "Amber", red: "Red" };

export function RagDot({ rag, label }: { rag: Rag; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" title={`${label}: ${RAG_LABEL[rag]}`}>
      <span className={cn("size-2.5 rounded-full", RAG_CLASS[rag])} aria-hidden />
      <span className="sr-only">
        {label} {RAG_LABEL[rag]}
      </span>
      <span className="text-muted-foreground">{RAG_LABEL[rag]}</span>
    </span>
  );
}

export const MODEL_LABEL = { project: "Project", operate: "Operate", hybrid: "Hybrid" } as const;

/** Distinct series colours drawn from the existing brand-green ramp plus warning amber. */
export const SERIES_COLORS = [
  "oklch(0.742 0.181 129.5)",
  "oklch(0.48 0.12 132)",
  "oklch(0.82 0.11 130)",
  "oklch(0.34 0.08 135)",
  "oklch(0.78 0.16 75)",
  "oklch(0.62 0.15 130)",
  "oklch(0.70 0 0)",
];

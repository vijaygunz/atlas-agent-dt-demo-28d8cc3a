import { AlertTriangle, Check, ChevronDown, ListTree } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { ReasoningTraceStep } from "@/data/reasoning";
import { cn } from "@/lib/utils";

export function ReasoningTrace({
  steps,
  label = "How did Atlas decide this?",
  tour,
}: {
  steps: ReasoningTraceStep[];
  label?: string;
  tour?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="min-w-0">
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="link"
          size="sm"
          {...(tour ? { "data-tour": tour } : {})}
          className="h-auto max-w-full justify-start gap-1.5 whitespace-normal px-0 py-1 text-left text-xs"
        >
          <ListTree className="size-3.5" />
          <span>{label}</span>
          <ChevronDown
            className={cn("size-3.5 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="mt-2 space-y-2 rounded-md border border-border bg-secondary/30 p-3">
          {steps.map((step, index) => {
            const status = step.status ?? "neutral";
            return (
              <li key={`${step.label}-${index}`} className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                    status === "passed" && "border-primary/40 bg-primary/10 text-primary",
                    status === "failed" &&
                      "border-destructive/40 bg-destructive/10 text-destructive",
                    status === "neutral" && "border-border bg-background text-foreground",
                  )}
                >
                  {status === "passed" ? (
                    <Check className="size-3.5" />
                  ) : status === "failed" ? (
                    <AlertTriangle className="size-3.5" />
                  ) : (
                    index + 1
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      status === "failed" && "text-destructive",
                    )}
                  >
                    {index + 1}. {step.label}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
                </div>
                {status !== "neutral" ? (
                  <span
                    className={cn(
                      "shrink-0 text-xs font-medium",
                      status === "passed" ? "text-primary" : "text-destructive",
                    )}
                  >
                    {status === "passed" ? "Passed" : "Failed"}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
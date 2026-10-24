import { CheckCircle2, Circle, PhoneCall } from "lucide-react";

import { markOffline, useCollabVersion } from "@/data/collab";
import type { StepRow } from "@/data/collab-steps";
import { cn } from "@/lib/utils";

/** Which staffing steps happened in Atlas vs outside it. Pending steps can be marked "done offline". */
export function OfflineChecklist({ objKey, label, steps }: { objKey: string; label: string; steps: StepRow[] }) {
  useCollabVersion();
  const done = steps.filter((s) => s.state !== "pending");
  const inAtlas = steps.filter((s) => s.state === "atlas").length;
  return (
    <div className="rounded-md border border-border p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium">Offline work indicator</span>
        <span className="text-muted-foreground">{inAtlas}/{done.length || 0} completed steps happened in Atlas</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {steps.map((s) => (
          <button
            key={s.step}
            type="button"
            disabled={s.state === "atlas"}
            onClick={() => markOffline(objKey, label, s.step, s.state !== "offline")}
            title={s.state === "atlas" ? "Recorded in Atlas" : s.state === "offline" ? "Happened outside Atlas — click to undo" : "Not yet done — click if it happened outside Atlas"}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] capitalize",
              s.state === "atlas" && "border-primary/40 bg-primary/10",
              s.state === "offline" && "border-warning bg-warning/15",
              s.state === "pending" && "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {s.state === "atlas" ? <CheckCircle2 className="size-3 text-primary" /> : s.state === "offline" ? <PhoneCall className="size-3" /> : <Circle className="size-3" />}
            {s.step}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Green = in Atlas · amber = done by email, call or chat. Click a grey step to record it as offline.</p>
    </div>
  );
}

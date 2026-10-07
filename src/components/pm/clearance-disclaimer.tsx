import { ShieldQuestion } from "lucide-react";

import { CLEARANCE_DISCLAIMER } from "@/data/clearance";
import { cn } from "@/lib/utils";

export function ClearanceDisclaimer({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground", className)}>
      <ShieldQuestion className="mt-px size-3.5 shrink-0" />
      {CLEARANCE_DISCLAIMER}
    </p>
  );
}

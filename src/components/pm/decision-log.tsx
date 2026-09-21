import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getEndorsements, undoDecision, type Decision, type EndorsementRecord } from "@/data/store";
import { cn } from "@/lib/utils";

const LABEL: Record<Decision, string> = {
  endorsed: "Endorsed",
  "endorsed-with-change": "Endorsed with change",
  rejected: "Rejected",
};

function remaining(until: number, now: number) {
  const ms = Math.max(0, until - now);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function DecisionLog() {
  const records: EndorsementRecord[] = getEndorsements();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (records.length === 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [records.length]);

  if (records.length === 0) return null;

  return (
    <Card className="mt-6 shadow-card">
      <CardHeader>
        <CardTitle>Decisions this session</CardTitle>
        <CardDescription>
          Each decision writes an approval record and an audit event. Reversible within 24 hours.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {records.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-secondary/40 p-3"
          >
            <Badge
              variant="outline"
              className={cn(
                "font-normal",
                r.decision === "rejected"
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-primary/40 bg-primary/10 text-primary",
              )}
            >
              {LABEL[r.decision]}
            </Badge>
            <span className="text-sm font-medium">{r.practitionerName}</span>
            <span className="min-w-0 truncate text-xs text-muted-foreground">{r.optionTitle}</span>
            <span className="ml-auto flex items-center gap-3">
              <span className="text-xs tabular-nums text-muted-foreground">
                Reversible within 24h · {remaining(r.reversibleUntil, now)}
              </span>
              <Button size="sm" variant="outline" onClick={() => undoDecision(r.id)}>
                <RotateCcw className="size-3.5" />
                Undo
              </Button>
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

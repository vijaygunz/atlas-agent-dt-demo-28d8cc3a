import { useMemo, useState } from "react";
import { Globe2, RefreshCw, CheckCircle2 } from "lucide-react";

import { PersonLink } from "@/components/people/person-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/data/holds";
import { getHold, placeSoftHold, releaseSoftHold } from "@/data/request-store";
import type { ResourceRequest } from "@/data/request";
import {
  homeOfferingLead,
  LOCAL_FILL_MIN,
  recordSync,
  SEA_MEMBER_FIRMS,
  searchMemberFirms,
  syncRecords,
  syncStatus,
  type CheckState,
} from "@/data/cross-border";
import { cn } from "@/lib/utils";

const tone: Record<CheckState, string> = {
  pass: "border-border bg-secondary text-foreground",
  watch: "border-warning/40 bg-warning/10 text-foreground",
  fail: "border-destructive/40 bg-destructive/10 text-destructive",
};

export function SyncChip({ holdId }: { holdId: string }) {
  syncRecords.useVersion();
  const now = useNow(1000);
  const s = syncStatus(holdId, now);
  if (!s) return null;
  return (
    <Badge variant="outline" className="gap-1 font-normal">
      {s.state === "synced" ? <CheckCircle2 className="size-3 text-primary" /> : <RefreshCw className="size-3 animate-spin" />}
      {s.state === "synced" ? `Updated in ${s.country} system` : `Syncing to ${s.country}…`}
    </Badge>
  );
}

export function CrossBorderSearch({ request, localCount }: { request: ResourceRequest; localCount: number }) {
  const unfillable = localCount < LOCAL_FILL_MIN;
  const [open, setOpen] = useState(unfillable);
  const results = useMemo(() => (open ? searchMemberFirms(request) : []), [open, request]);

  return (
    <Card className={cn("mt-6 shadow-card", unfillable && "border-warning/50")} data-tour="cross-border">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Globe2 className="size-4 text-primary" /> Search SEA member firms
        </CardTitle>
        <CardDescription>
          {unfillable
            ? `Only ${localCount} local candidate${localCount === 1 ? "" : "s"} clear the bar, so Atlas looked in ${SEA_MEMBER_FIRMS.join(", ")}.`
            : `Enough local candidates. You can still look in ${SEA_MEMBER_FIRMS.join(", ")}.`}{" "}
          Confirming a cross-border person adds their home-country Offering Lead to the approval chain.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!open ? (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Search member firms</Button>
        ) : results.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one in the member firms matches this grade and skills with at least 20% free time across these weeks.</p>
        ) : (
          results.map((c) => {
            const hold = getHold(request.id, c.practitioner.id);
            return (
              <div key={c.practitioner.id} className="space-y-2 rounded-md border border-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    <PersonLink id={c.practitioner.id} from="shortlist">{c.practitioner.name}</PersonLink>
                  </span>
                  <Badge variant="secondary" className="font-normal">{c.practitioner.homeCountry}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {c.practitioner.grade} · {c.freePct}% free · home Offering Lead {homeOfferingLead(c.practitioner.homeCountry)}
                  </span>
                  {hold ? <SyncChip holdId={hold.id} /> : null}
                  <div className="ml-auto">
                    {hold ? (
                      <Button size="sm" variant="ghost" onClick={() => releaseSoftHold(hold.id)}>Release</Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={c.blocked}
                        onClick={() => {
                          const h = placeSoftHold({ request, practitionerId: c.practitioner.id, practitionerName: c.practitioner.name });
                          recordSync(h.id, c.practitioner);
                        }}
                      >
                        {c.blocked ? "Blocked by a check" : "Soft-book"}
                      </Button>
                    )}
                  </div>
                </div>
                {c.matchedSkills.length ? (
                  <p className="text-xs text-muted-foreground">Matched skills: {c.matchedSkills.join(", ")}</p>
                ) : null}
                <div className="flex flex-wrap gap-1.5">
                  {c.checks.map((k) => (
                    <Tooltip key={k.id}>
                      <TooltipTrigger asChild>
                        <span className={cn("cursor-help rounded-full border px-2 py-0.5 text-xs", tone[k.state])}>
                          {k.label}: {k.state === "pass" ? "OK" : k.state === "watch" ? "Check" : "Fails"}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">{k.detail}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

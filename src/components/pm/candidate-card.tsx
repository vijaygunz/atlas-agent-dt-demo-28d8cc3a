import { Check, Clock, Undo2 } from "lucide-react";
import { PersonLink } from "@/components/people/person-link";

import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ReasoningTrace } from "@/components/pm/reasoning-trace";
import type { ShortlistCandidate } from "@/data/shortlist";
import { cn } from "@/lib/utils";
import { canSeeField,usePolicyVersion } from '@/data/admin-policy';

export function FactorBars({ candidate }: { candidate: ShortlistCandidate }) {
  return (
    <div className="space-y-2.5">
      {candidate.factors.map((f) => (
        <div key={f.label} className="grid grid-cols-[150px_1fr_auto] items-center gap-3">
          <span className="text-xs font-medium">{f.label}</span>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn(
                "h-full rounded-full",
                f.value >= 70 ? "bg-primary" : f.value >= 45 ? "bg-amber-500" : "bg-destructive",
              )}
              style={{ width: `${Math.max(4, f.value)}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">{f.detail}</span>
        </div>
      ))}
    </div>
  );
}

export function CandidateCard({
  candidate,
  selected,
  onToggleCompare,
  onSoftHold,
  onRelease,
  holdExpiresAt,
  evaluatedCount,
  rankedCount,
  tour = false,
}: {
  candidate: ShortlistCandidate;
  selected: boolean;
  onToggleCompare: () => void;
  onSoftHold: () => void;
  onRelease: () => void;
  holdExpiresAt: number | null;
  evaluatedCount: number;
  rankedCount: number;
  /** Marks this card as the one the presenter demo tour points at. */
  tour?: boolean;
}) {
  const p = candidate.practitioner;
  usePolicyVersion();
  return (
    <Card className={cn("shadow-card", selected && "ring-2 ring-primary")}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
            {candidate.rank}
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight"><PersonLink id={p.id} from="shortlist">{p.name}</PersonLink></p>
            <p className="text-xs text-muted-foreground">
              {p.grade} · {p.capability} · {p.location}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {candidate.sourceTeam&&<Badge variant="outline">Source team · {p.subOffering}</Badge>}
            {candidate.priorClientWork ? (
              <Badge variant="secondary" className="font-normal">
                Worked with this client
              </Badge>
            ) : null}
            {holdExpiresAt ? (
              <Badge className="gap-1 font-normal">
                <Clock className="size-3" /> Soft-booked placed
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p
          className="text-sm leading-relaxed text-muted-foreground"
          {...(tour ? { "data-tour": "shortlist-fit" } : {})}
        >
          {candidate.summary}
        </p>

        <ReasoningTrace
          steps={[
            {
              label: "Built the eligible pool",
              detail: `${evaluatedCount} Singapore practitioners matched the requested level eligibility and capability, skills or source-team criteria.`,
            },
            {
              label: "Applied hard eligibility checks",
              detail: `${rankedCount} cleared independence, required clearance, leave and minimum availability checks.`,
              status: "passed",
            },
            ...candidate.factors.map((factor) => ({
              label: factor.label,
              detail: `${factor.detail} (${factor.value}/100 strength for this factor).`,
            })),
            {
              label: "Result",
              detail: `Ranked ${candidate.rank} of ${rankedCount} eligible candidates; the top ${Math.min(5, rankedCount)} are shown.`,
            },
          ]}
        />

        <FactorBars candidate={candidate} />
        <p className="text-sm">Cost to project · {p.levelBand}: {canSeeField('rates')?`SGD ${candidate.costToProject.toLocaleString('en-SG')}`:'Restricted'}</p>
        {!!candidate.pastProjects?.length&&<div className="space-y-1"><p className="text-xs font-medium">M&A past projects</p>{candidate.pastProjects.map(project=><p key={project} className="text-xs text-muted-foreground">{project}</p>)}</div>}

        <div className="flex flex-wrap gap-1.5">
          {candidate.matchedSkills.map((s) => (
            <Badge key={s} variant="secondary" className="gap-1 font-normal">
              <Check className="size-3 text-primary" />
              {s}
            </Badge>
          ))}
          {candidate.missingSkills.map((s) => (
            <Badge key={s} variant="outline" className="font-normal text-muted-foreground">
              {s} — gap
            </Badge>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {holdExpiresAt ? (
            <Button variant="outline" size="sm" onClick={onRelease}>
              <Undo2 className="size-4" /> Release soft-booked
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onSoftHold}
              {...(tour ? { "data-tour": "shortlist-confirm" } : {})}
            >
              Place soft-booked
            </Button>
          )}
          <Button variant={selected ? "secondary" : "outline"} size="sm" onClick={onToggleCompare}>
            {selected ? "Selected for compare" : "Compare"}
          </Button>
          {holdExpiresAt ? (
            <span className="text-xs text-muted-foreground">
              Hold expires {new Date(holdExpiresAt).toLocaleString("en-SG", { dateStyle: "medium", timeStyle: "short" })} · awaiting Offering Lead confirmation
            </span>
          ) : null}
        </div>
        <ClearanceDisclaimer />
      </CardContent>
    </Card>
  );
}

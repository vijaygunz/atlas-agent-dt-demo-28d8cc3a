import { Check, GraduationCap, PencilLine, RotateCcw, Target, Wrench, X } from "lucide-react";
import { PersonLink } from "@/components/people/person-link";
import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReasoningTrace } from "@/components/pm/reasoning-trace";
import type { BenchEntry } from "@/data";
import { getBenchProposal, type BenchProposalOption, type ProposalKind } from "@/data/matching";
import { getEndorsementFor, recordDecision, undoDecision, type Decision } from "@/data/store";
import { cn } from "@/lib/utils";
import { useRmViewing } from '@/data/rm-viewing';

const KIND_ICON: Record<ProposalKind, typeof Target> = {
  Opportunity: Target,
  Internal: Wrench,
  Learning: GraduationCap,
};

const KIND_LABEL: Record<ProposalKind, string> = {
  Opportunity: "Option A · Internal opportunity",
  Internal: "Option B · Proposal & asset work",
  Learning: "Option C · Targeted learning",
};

const DECISION_LABEL: Record<Decision, string> = {
  endorsed: "Endorsed",
  "endorsed-with-change": "Endorsed with change",
  rejected: "Rejected",
};

function useCountdown(until: number | undefined): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return "";
  const ms = Math.max(0, until - now);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function BenchProposalCard({ entry, index }: { entry: BenchEntry; index: number }) {
  const viewing = useRmViewing();
  const readOnly = viewing.isRm && !viewing.actIds.has(entry.practitioner.id);
  const p = entry.practitioner;
  const proposal = getBenchProposal(entry, index);
  const decided = getEndorsementFor(p.id);
  const [selected, setSelected] = useState<string>(proposal.options[0]?.id ?? "");
  const countdown = useCountdown(decided?.reversibleUntil);

  const option =
    proposal.options.find((o) => o.id === (decided?.optionId ?? selected)) ?? proposal.options[0]!;

  function decide(decision: Decision, opt: BenchProposalOption) {
    recordDecision({
      practitionerId: p.id,
      practitionerName: p.name,
      optionId: opt.id,
      optionTitle: opt.title,
      optionPercent: opt.percent,
      engagementId: opt.engagementId,
      billable: opt.billable,
      decision,
      note:
        decision === "endorsed-with-change"
          ? "Endorsed at half the proposed load to keep room for pipeline conversion."
          : undefined,
      rationale: opt.fit,
    });
  }

  return (
    <Card
      className="shadow-card"
      {...(index === 0 ? { "data-tour": "bench-proposal" } : {})}
    >
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base"><PersonLink id={p.id} from="bench">{p.name}</PersonLink></CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {p.grade} · {p.capability} · {p.industry} · {p.location}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="border-destructive/40 bg-destructive/10 text-destructive">
              {entry.unallocatedDays} unallocated days
            </Badge>
            <Badge variant="secondary" className="font-normal">
              {entry.averageAllocationPct}% average load
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {p.skills.map((s) => (
            <Badge key={s} variant="secondary" className="font-normal text-[11px]">
              {s}
            </Badge>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Atlas proposal · {proposal.agent}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{proposal.headline}</p>
          <ReasoningTrace
            steps={option.reasoning}
            {...(index === 0 ? { tour: "bench-reasoning" } : {})}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {proposal.options.map((opt) => {
            const Icon = KIND_ICON[opt.kind];
            const active = (decided?.optionId ?? selected) === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(decided)}
                onClick={() => setSelected(opt.id)}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  active ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/60",
                  decided && !active && "opacity-50",
                )}
              >
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Icon className="size-3.5" />
                  {KIND_LABEL[opt.kind]}
                </span>
                <p className="mt-2 text-sm font-medium">{opt.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{opt.detail}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Fit: </span>
                  {opt.fit}
                </p>
              </button>
            );
          })}
        </div>

        {decided ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-secondary/50 p-3">
            <Badge
              variant="outline"
              className={cn(
                "font-normal",
                decided.decision === "rejected"
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-primary/40 bg-primary/10 text-primary",
              )}
            >
              {DECISION_LABEL[decided.decision]}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {decided.optionTitle} · approval and audit record created
            </span>
            <span className="ml-auto flex items-center gap-3">
              <span className="text-xs tabular-nums text-muted-foreground">
                Reversible within 24h · {countdown}
              </span>
              <Button size="sm" variant="outline" disabled={readOnly} onClick={() => undoDecision(decided.id)}>
                <RotateCcw className="size-3.5" />
                Undo
              </Button>
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={readOnly}
              onClick={() => decide("endorsed", option)}
              {...(index === 0 ? { "data-tour": "bench-endorse" } : {})}
            >
              <Check className="size-3.5" />
              Endorse
            </Button>
            <Button size="sm" variant="outline" disabled={readOnly} onClick={() => decide("endorsed-with-change", option)}>
              <PencilLine className="size-3.5" />
              Endorse with change
            </Button>
            <Button size="sm" variant="ghost" disabled={readOnly} onClick={() => decide("rejected", option)}>
              <X className="size-3.5" />
              Reject
            </Button>
            <span className="text-xs text-muted-foreground">
              Applies to the selected option · {option.percent}% for weeks 1-3
            </span>
          </div>
        )}
        <ClearanceDisclaimer />
      </CardContent>
    </Card>
  );
}

import { ArrowUpRight, Check, Database, PencilLine, X } from "lucide-react";
import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ReasoningTrace } from "@/components/pm/reasoning-trace";
import { Textarea } from "@/components/ui/textarea";
import type { ChainStep, GuardrailCheck, InboxItem } from "@/data/approvals";
import {
  decideInboxItem,
  getInboxDecision,
  INBOX_DECISION_LABEL,
  type InboxDecision,
} from "@/data/inbox-store";
import { displayApprovalRole, displayInboxType, displayPersonaLabel } from "@/data/role-labels";
import { cn } from "@/lib/utils";
import { useSession } from "@/data/session";

const DECISIONS: { key: InboxDecision; label: string; icon: typeof Check }[] = [
  { key: "approve", label: "Approve", icon: Check },
  { key: "approve-with-change", label: "Approve with change", icon: PencilLine },
  { key: "reject", label: "Reject", icon: X },
  { key: "escalate", label: "Escalate", icon: ArrowUpRight },
];

const STATUS_STYLE: Record<string, string> = {
  pending: "border-border bg-secondary text-foreground",
  approved: "border-primary/40 bg-primary/10 text-primary",
  "approved-with-change": "border-primary/40 bg-primary/10 text-primary",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
  escalated: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  "approved-with-change": "Approved with change",
  rejected: "Rejected",
  escalated: "Escalated",
};

function ChainRow({ step, index }: { step: ChainStep; index: number }) {
  const tone =
    step.status === "approved"
      ? "border-primary/40 bg-primary/10 text-primary"
      : step.status === "blocked"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : step.status === "not required"
          ? "border-border bg-secondary text-muted-foreground"
          : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400";

  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium">
        {index + 1}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {step.name}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {displayApprovalRole(step.role)}
          </span>
        </p>
        <p className="text-xs text-muted-foreground">{step.note}</p>
      </div>
      <Badge variant="outline" className={cn("ml-auto shrink-0 font-normal capitalize", tone)}>
        {step.status}
      </Badge>
    </div>
  );
}

export function ApprovalItemCard({ item }: { item: InboxItem }) {
  const session = useSession();
  const record = getInboxDecision(item.id);
  const [rationale, setRationale] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');
  const decided = item.status !== "pending" && item.status !== "escalated";
  const failing = item.guardrails.filter((g) => !g.passed);

  function submit(decision: InboxDecision) {
    if (rationale.trim().length < 10) {
      setAttempted(true);
      return;
    }
    try { decideInboxItem({
      item,
      decision,
      rationale: rationale.trim(),
      decidedBy: session ? `${session.name} (${session.role})` : "Demo reviewer",
    }); } catch (error) { setError(error instanceof Error ? error.message : 'Decision failed.'); return; }
    setError('');
    setRationale("");
    setAttempted(false);
  }

  return (
    <Card className="shadow-card">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="font-normal">
            {displayInboxType(item.type)}
          </Badge>
          <Badge variant="outline" className={cn("font-normal", STATUS_STYLE[item.status])}>
            {STATUS_LABEL[item.status]}
          </Badge>
          {failing.length > 0 ? (
            <Badge
              variant="outline"
              className="border-destructive/40 bg-destructive/10 font-normal text-destructive"
            >
              {failing.length} guardrail {failing.length === 1 ? "failure" : "failures"}
            </Badge>
          ) : null}
          <span className="ml-auto text-xs text-muted-foreground">{item.id}</span>
        </div>
        <p className="text-base font-semibold leading-snug">{item.proposal}</p>
        <p className="text-xs text-muted-foreground">
          Proposed by <span className="font-medium text-foreground">{item.proposedBy}</span> ·{" "}
          {item.client} · {item.engagementName} ·{" "}
          {new Date(item.createdAt).toLocaleString("en-SG", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Agent rationale
          </p>
          <p className="mt-1 text-sm leading-relaxed">{item.rationale}</p>
        </div>

        <div>
          <ReasoningTrace
            label="How did Atlas check the guardrails?"
            steps={[
              ...item.guardrails.map((check: GuardrailCheck) => ({
                label: `${check.name} check`,
                detail: check.detail,
                status: check.passed ? ("passed" as const) : ("failed" as const),
              })),
              {
                label: "Result",
                detail: failing.length
                  ? `Blocked pending resolution or the required human override because ${failing.length} guardrail ${failing.length === 1 ? "failed" : "failed"}.`
                  : "All guardrail checks passed; the approval chain can continue.",
                status: failing.length ? ("failed" as const) : ("passed" as const),
              },
            ]}
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Approval chain
          </p>
          <div className="space-y-3 rounded-lg border border-border p-3">
            {item.chain.map((step, i) => (
              <ChainRow key={step.role} step={step} index={i} />
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Database className="size-3.5" /> Data the agent used
          </p>
          <div className="flex flex-wrap gap-2">
            {item.dataAccessed.map((d) => (
              <Badge key={d} variant="outline" className="font-normal text-muted-foreground">
                {d}
              </Badge>
            ))}
          </div>
        </div>

        {record ? (
          <div className="rounded-lg border border-border bg-secondary/40 p-3">
            <p className="text-sm font-medium">
              {INBOX_DECISION_LABEL[record.decision]} by {displayPersonaLabel(record.decidedBy)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">“{record.rationale}”</p>
            <p className="mt-1 text-xs text-muted-foreground">Written to the audit log.</p>
          </div>
        ) : decided ? (
          <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">
            Decided before this session — see the audit log for the recorded rationale.
          </div>
        ) : (
          <div className="space-y-2">
            <label htmlFor={`rationale-${item.id}`} className="text-sm font-medium">
              Decision rationale <span className="text-destructive">*</span>
            </label>
            <Textarea
              id={`rationale-${item.id}`}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Explain the decision — this is written to the audit log and is required."
              className="min-h-20"
            />
            {attempted && rationale.trim().length < 10 ? (
              <p className="text-xs text-destructive">
                A written rationale of at least 10 characters is required before deciding.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-1">
              {error && <p role="alert" className="w-full text-xs text-destructive">{error}</p>}
              {DECISIONS.map((d) => (
                <Button
                  key={d.key}
                  size="sm"
                  variant={d.key === "approve" ? "default" : "outline"}
                  onClick={() => submit(d.key)}
                  className={cn(
                    d.key === "reject" &&
                      "border-destructive/40 text-destructive hover:bg-destructive/10",
                  )}
                >
                  <d.icon className="size-4" />
                  {d.label}
                </Button>
              ))}
            </div>
          </div>
        )}
        <ClearanceDisclaimer />
      </CardContent>
    </Card>
  );
}

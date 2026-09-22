import { AlertTriangle, ArrowUpRight, Check, Database, PencilLine, X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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

function Guardrail({ check }: { check: GuardrailCheck }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        check.passed
          ? "border-primary/30 bg-primary/5"
          : "border-destructive/40 bg-destructive/5",
      )}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        {check.passed ? (
          <Check className="size-4 text-primary" />
        ) : (
          <AlertTriangle className="size-4 text-destructive" />
        )}
        {check.name}
        <span
          className={cn(
            "ml-auto text-xs font-normal",
            check.passed ? "text-primary" : "text-destructive",
          )}
        >
          {check.passed ? "Passed" : "Failed"}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{check.detail}</p>
    </div>
  );
}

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
  const decided = item.status !== "pending" && item.status !== "escalated";
  const failing = item.guardrails.filter((g) => !g.passed);

  function submit(decision: InboxDecision) {
    if (rationale.trim().length < 10) {
      setAttempted(true);
      return;
    }
    decideInboxItem({
      item,
      decision,
      rationale: rationale.trim(),
      decidedBy: session ? `${session.name} (${session.role})` : "Demo reviewer",
    });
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
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Guardrail checks
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {item.guardrails.map((g) => (
              <Guardrail key={g.name} check={g} />
            ))}
          </div>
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
      </CardContent>
    </Card>
  );
}

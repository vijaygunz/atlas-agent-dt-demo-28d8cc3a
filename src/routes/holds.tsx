import { SyncChip } from "@/components/pm/cross-border-search";
import { ObjectThread } from "@/components/collab/object-thread";
import { createFileRoute } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { AlertTriangle, Check, Clock, ShieldCheck, ShieldX, UserCheck } from "lucide-react";
import { useEffect, useMemo } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { ReasoningTrace } from "@/components/pm/reasoning-trace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  approveConfirmationStep,
  expireDueHolds,
  formatCountdown,
  getHoldViews,
  requestConfirmation,
  useHoldsVersion,
  useNow,
  type ConfirmationStep,
  type HoldView,
} from "@/data/holds";
import { weeks, weekRange } from "@/data/calendar";
import { cn } from "@/lib/utils";
import { displayApprovalRole } from "@/data/role-labels";
import { CrBudgetCheck,holdCrBudget } from '@/components/pm/cr-budget-check';
import { changeRequests,crCommitments } from '@/data/change-requests';

export const Route = createFileRoute("/holds")({
  component: HoldsPage,
  head: () => ({
    meta: [
      { title: "Holds & guardrails · Atlas Resourcing" },
      {
        name: "description",
        content:
          "Soft-bookings with a five business-day countdown, independence gating and a two-step confirmation chain.",
      },
      { property: "og:title", content: "Holds & guardrails · Atlas Resourcing" },
      {
        property: "og:description",
        content: "Track soft-bookings, auto-expiry and the approval chain behind every confirmation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function stepIcon(status: ConfirmationStep["status"]) {
  if (status === "done") return <Check className="size-3.5" />;
  if (status === "blocked") return <ShieldX className="size-3.5" />;
  return <Clock className="size-3.5" />;
}

function HoldCard({ hold, now }: { hold: HoldView; now: number }) {
  changeRequests.useVersion();crCommitments.useVersion();
  const budget=holdCrBudget(hold);
  const remaining = hold.expiresAt - now;
  const urgent = remaining < 24 * 3_600_000;
  const confirmation = hold.confirmation;

  return (
    <Card className="shadow-[var(--shadow-card)]">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base"><PersonLink id={hold.practitioner.id} from="approval">{hold.practitioner.name}</PersonLink></CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {hold.practitioner.grade} · {hold.practitioner.capability} · {hold.context}
            </p>
            <div className="mt-1"><SyncChip holdId={hold.id} /></div>
          </div>
          <div className="text-right">
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium tabular-nums",
                remaining <= 0
                  ? "bg-muted text-muted-foreground"
                  : urgent
                    ? "bg-destructive/10 text-destructive"
                    : "bg-primary/10 text-primary",
              )}
            >
              <Clock className="size-3.5" />
              {formatCountdown(remaining)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {remaining <= 0 ? "Auto-expired" : "until auto-expiry"}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <CrBudgetCheck hold={hold}/>
        <div className="grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Effort</p>
            <p className="font-medium">{hold.percent}%</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Window</p>
            <p className="font-medium">
              {weekRange(hold.startWeek,hold.endWeek)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Placed</p>
            <p className="font-medium">{new Date(hold.createdAt).toLocaleDateString("en-SG")}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Source</p>
            <p className="font-medium">{hold.source}</p>
          </div>
        </div>

        <div
          {...(hold.independenceGreen ? {} : { "data-tour": "guardrail-block" })}
          className={cn(
            "flex items-start gap-2 rounded-lg border p-3 text-sm",
            hold.independenceGreen
              ? "border-primary/30 bg-primary/5"
              : "border-destructive/40 bg-destructive/5",
          )}
        >
          {hold.independenceGreen ? (
            <ShieldCheck className="mt-0.5 size-4 text-primary" />
          ) : (
            <ShieldX className="mt-0.5 size-4 text-destructive" />
          )}
          <div>
            <p className="font-medium">
              Independence {hold.independenceGreen ? "green" : "red — confirmation blocked"}
            </p>
            <p className="text-muted-foreground">{hold.independenceReason}</p>
          </div>
        </div>

        <ReasoningTrace
          label="How did Atlas check this allocation?"
          {...(!hold.independenceGreen ? { tour: "guardrail-reasoning" } : {})}
          steps={[
            {
              label: "Independence check",
              detail: hold.independenceReason,
              status: hold.independenceGreen ? "passed" : "failed",
            },
            {
              label: "Confirmation route check",
              detail: hold.requiresPartner
                ? `${hold.practitioner.grade} is Manager grade or above, so Offering Lead and Client Partner approval are required.`
                : `${hold.practitioner.grade} is below Manager grade, so Offering Lead approval is required and Client Partner approval is not required.`,
              status: "passed",
            },
            {
              label: "Result",
              detail: hold.independenceGreen
                ? "The allocation can enter the human confirmation chain."
                : "Confirmation is blocked until Risk clears the independence conflict.",
              status: hold.independenceGreen ? "passed" : "failed",
            },
          ]}
        />

        {confirmation ? (
          <div className="space-y-3">
            <p className="text-sm font-medium">Confirmation chain</p>
            <ol className="space-y-3">
              {confirmation.steps.map((step) => (
                <li key={step.role} className="flex gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                      step.status === "done"
                        ? "bg-primary text-primary-foreground"
                        : step.status === "not required"
                          ? "bg-muted text-muted-foreground"
                          : "bg-secondary text-foreground",
                    )}
                  >
                    {stepIcon(step.status)}
                  </span>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">
                        {displayApprovalRole(step.label.replace(" approval", ""))} approval
                      </p>
                      <Badge variant={step.status === "done" ? "default" : "secondary"} className="font-normal">
                        {step.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{step.actor}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{step.detail}</p>
                    {step.status === "pending" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => approveConfirmationStep(hold.id, step.role)}
                      >
                        <UserCheck className="size-3.5" /> Record {displayApprovalRole(step.role)} approval
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
            {confirmation.complete ? (
              <p className="rounded-lg bg-primary/10 p-3 text-sm text-primary">
                Allocation confirmed — the soft-booked is now a committed booking.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!hold.independenceGreen||!budget.passed} onClick={() => requestConfirmation(hold)}>
              Request confirmation
            </Button>
            <p className="text-xs text-muted-foreground">
              {hold.independenceGreen
                ? `Opens a ${hold.requiresPartner ? "two" : "one"}-step chain. Atlas approaches ${hold.practitioner.careerCoach} (Career Coach) first, never ${hold.practitioner.name} directly.`
                : "Blocked: an allocation cannot be confirmed without a green independence signal. Clear the conflict with Risk first."}
            </p>
          </div>
        )}
        <ObjectThread objKey={`hold:${hold.id}`} label={`${hold.practitioner.name} · ${hold.context}`} />
      </CardContent>
    </Card>
  );
}

function HoldsPage() {
  useHoldsVersion();
  const now = useNow();

  useEffect(() => {
    expireDueHolds();
  }, [now]);

  const holds = useMemo(() => getHoldViews(), [now]);
  const expiringSoon = holds.filter((h) => h.expiresAt - now < 24 * 3_600_000).length;

  return (
    <AppShell
      title="Holds"
      description="Soft-bookings run for five business days and release themselves. Confirmation needs a green independence signal and a named approval chain."
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="shadow-[var(--shadow-card)]">
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Active soft-bookings</p>
            <p className="text-2xl font-semibold">{holds.length}</p>
          </CardContent>
        </Card>
        <Card className="shadow-[var(--shadow-card)]">
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Expiring inside 24 hours</p>
            <p className="text-2xl font-semibold">{expiringSoon}</p>
          </CardContent>
        </Card>
        <Card className="shadow-[var(--shadow-card)]">
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Blocked on independence</p>
            <p className="text-2xl font-semibold">{holds.filter((h) => !h.independenceGreen).length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6 border-primary/30 bg-primary/5 shadow-none">
        <CardContent className="flex items-start gap-3 pt-6 text-sm">
          <AlertTriangle className="mt-0.5 size-4 text-primary" />
          <p>
            An Engagement Partner can place a soft-booked on their own authority. Turning it into a
            confirmed booking always needs the Offering Lead, plus the Client Partner for
            Manager grade and above.
          </p>
        </CardContent>
      </Card>

      <Separator className="mb-6" />

      <div className="grid gap-4">
        {holds.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No live soft-bookings. Place one from a shortlist to see the countdown.
            </CardContent>
          </Card>
        ) : (
          holds.map((hold) => <HoldCard key={hold.id} hold={hold} now={now} />)
        )}
      </div>
    </AppShell>
  );
}

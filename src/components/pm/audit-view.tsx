import {usePolicyVersion} from '@/data/admin-policy';
import { PersonLink } from "@/components/people/person-link";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ACTION_TYPES,
  RETENTION_NOTICE,
  agentNames,
  auditToCsv,
  canSeeSensitive,canSeeSensitiveField,
  downloadCsv,
  getAuditEntries,
  getNegotiationThreads,
  maskField,
  type AuditPersona,
} from "@/data/audit";
import { displayBookingLabel, displayPersonaLabel } from "@/data/role-labels";
import { cn } from "@/lib/utils";

const ALL = "__all";

function formatTs(iso: string): string {
  return new Date(iso).toLocaleString("en-SG", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AuditView({ persona }: { persona: AuditPersona }) {
  usePolicyVersion();
  const [agent, setAgent] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const country = persona === "Regional Managing Partner" ? undefined : "Singapore";
  const all = useMemo(() => getAuditEntries(country), [country]);
  const threads = useMemo(() => getNegotiationThreads(country), [country]);
  const cleared = canSeeSensitive(persona);

  const entries = useMemo(
    () =>
      all.filter((e) => {
        if (agent !== ALL && e.agent !== agent) return false;
        if (action !== ALL && e.action !== action) return false;
        const day = e.timestamp.slice(0, 10);
        if (from && day < from) return false;
        if (to && day > to) return false;
        return true;
      }),
    [all, agent, action, from, to],
  );

  const overrides = entries.filter((e) => e.humanOverride).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
        <ShieldCheck className="size-4 text-primary" />
        <span className="font-medium">{RETENTION_NOTICE}</span>
        <span className="text-muted-foreground">
          · Every agent action, the data it touched and every human override are kept for regulatory
          review.
        </span>
      </div>

      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">Timeline ({entries.length})</TabsTrigger>
          <TabsTrigger value="negotiation">Negotiation exchanges ({threads.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <Card className="shadow-card">
            <CardContent className="flex flex-wrap items-end gap-3 pt-1">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Agent</p>
                <Select value={agent} onValueChange={setAgent}>
                  <SelectTrigger className="w-[190px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All agents</SelectItem>
                    {agentNames().map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Action type</p>
                <Select value={action} onValueChange={setAction}>
                  <SelectTrigger className="w-[230px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>All actions</SelectItem>
                    {ACTION_TYPES.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">From</p>
                <Input
                  type="date"
                  value={from}
                  onChange={(ev) => setFrom(ev.target.value)}
                  className="w-[160px]"
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">To</p>
                <Input
                  type="date"
                  value={to}
                  onChange={(ev) => setTo(ev.target.value)}
                  className="w-[160px]"
                />
              </div>
              <div className="ml-auto flex items-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setAgent(ALL);
                    setAction(ALL);
                    setFrom("");
                    setTo("");
                  }}
                >
                  Reset
                </Button>
                <Button
                  onClick={() =>
                    downloadCsv(
                      `atlas-audit-${new Date().toISOString().slice(0, 10)}.csv`,
                      auditToCsv(entries, persona),
                    )
                  }
                >
                  <Download className="mr-2 size-4" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{displayPersonaLabel(persona)}</Badge>
            <span>
              {entries.length} events · {overrides} with a human override ·{" "}
              {cleared ? "restricted fields visible" : "restricted fields masked for this persona"}
            </span>
          </div>

          <div className="space-y-2">
            {entries.map((e) => {
              const isOpen = open[e.id] ?? false;
              const Chevron = isOpen ? ChevronDown : ChevronRight;
              return (
                <Card key={e.id} className="shadow-card">
                  <CardContent className="pt-1">
                    <button
                      type="button"
                      className="flex w-full items-start gap-3 text-left"
                      onClick={() => setOpen((s) => ({ ...s, [e.id]: !isOpen }))}
                    >
                      <Chevron className="mt-1 size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                           <span className="text-sm font-semibold">{displayBookingLabel(displayPersonaLabel(e.action))}</span>
                          <Badge variant="outline">{e.agent}</Badge>
                          {e.humanOverride ? (
                            <Badge variant="destructive">
                              <UserCheck className="mr-1 size-3" />
                              Human override
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {e.practitionerId ? <PersonLink id={e.practitionerId} from="audit">{displayBookingLabel(displayPersonaLabel(e.subject))}</PersonLink> : displayBookingLabel(displayPersonaLabel(e.subject))} · {displayBookingLabel(displayPersonaLabel(e.outcome))}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatTs(e.timestamp)}
                      </span>
                    </button>

                    {isOpen ? (
                      <div className="mt-4 space-y-4 border-t border-border pt-4 pl-7">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Why the agent did this
                          </p>
                            <p className="mt-1 text-sm">{displayBookingLabel(displayPersonaLabel(e.summary))}</p>
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Tool calls
                          </p>
                          <ul className="mt-1 space-y-1">
                            {e.toolCalls.map((t) => (
                              <li key={t.name} className="text-sm">
                                <span className="font-mono text-xs">{t.name}</span>{" "}
                                <span className="text-muted-foreground">
                                  — {t.detail} ({t.durationMs}ms)
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Data fields used
                          </p>
                          {e.dataFields.some((f) => f.label === "Clearance check") ? (
                            <ClearanceDisclaimer className="mt-1" />
                          ) : null}
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {e.dataFields.map((f) => {
                              const masked = f.sensitive && !canSeeSensitiveField(f.label,persona);
                              return (
                                <div
                                  key={f.label}
                                  className={cn(
                                    "rounded-md border border-border px-3 py-2 text-sm",
                                    masked && "bg-muted/50",
                                  )}
                                >
                                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    {f.sensitive ? <Lock className="size-3" /> : null}
                                    {f.label}
                                    {f.sensitive ? (
                                      <span className="text-[10px] uppercase">restricted</span>
                                    ) : null}
                                  </p>
                                  <p className={cn(masked && "text-muted-foreground")}>
                                    {maskField(f, persona)}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {e.humanOverride ? (
                          <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                             <p className="font-medium">
                               Human override — {displayPersonaLabel(e.overrideBy ?? "")}
                             </p>
                             <p className="text-muted-foreground">
                               {displayPersonaLabel(e.overrideRationale ?? "")}
                             </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
            {entries.length === 0 ? (
              <Card className="shadow-card">
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  No events match these filters.
                </CardContent>
              </Card>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="negotiation" className="space-y-4">
          {threads.map((t) => (
            <Card key={t.id} className="shadow-card">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base">{t.topic}</CardTitle>
                  <Badge
                    variant={
                      t.outcomeTone === "declined"
                        ? "destructive"
                        : t.outcomeTone === "agreed"
                          ? "default"
                          : "secondary"
                    }
                  >
                    {t.outcomeTone === "declined"
                      ? "Not agreed"
                      : t.outcomeTone === "agreed"
                        ? "Agreed"
                        : "Agreed with change"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t.engagement} · started {formatTs(t.startedAt)}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                {t.messages.map((m, i) => {
                  const mine = m.side === "Project orchestrator";
                  return (
                    <div
                      key={i}
                      className={cn("flex", mine ? "justify-start" : "justify-end")}
                    >
                      <div
                        className={cn(
                          "max-w-[78%] rounded-lg px-3 py-2 text-sm",
                          mine
                            ? "bg-muted"
                            : "bg-primary/10 border border-primary/25",
                        )}
                      >
                        <p className="text-xs font-medium text-muted-foreground">
                          {m.side} · {m.speaker}
                        </p>
                        <p className="mt-1">{m.text}</p>
                      </div>
                    </div>
                  );
                })}
                <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
                  <span className="font-medium">Outcome: </span>
                  {t.outcome}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

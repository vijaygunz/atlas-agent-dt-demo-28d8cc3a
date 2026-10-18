import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { weeks } from "@/data/calendar";
import { getSelf } from "@/data/practitioner-self";
import {
  getMyBookings,
  getMyWeeks,
  getScheduleRequests,
  submitScheduleRequest,
  useScheduleRequestsVersion,
  type ChangeType,
} from "@/data/schedule-requests";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-schedule")({
  component: MySchedulePage,
  head: () => ({
    meta: [
      { title: "My Schedule · Atlas Resourcing" },
      { name: "description", content: "Your next 13 weeks and schedule change proposals sent to your Resource Manager." },
      { property: "og:title", content: "My Schedule · Atlas Resourcing" },
      { property: "og:description", content: "See your bookings and propose changes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const wk = (i: number) => weeks[i]?.label ?? `W${i + 1}`;
const TYPE_LABEL = { add: "Add booking", edit: "Edit dates or days", remove: "Request removal" } as const;
const ADD_KINDS = ["Learning", "Business development", "Annual leave"] as const;

function MySchedulePage() {
  useScheduleRequestsVersion();
  const p = getSelf();
  const [type, setType] = useState<ChangeType>("add");
  const [activity, setActivity] = useState<string>("Learning");
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(0);
  const [days, setDays] = useState(1);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!p) return <AppShell title="My Schedule" description=""><p className="text-sm">Profile not found.</p></AppShell>;

  const grid = getMyWeeks(p);
  const bookings = getMyBookings(p);
  const requests = getScheduleRequests(p.id);

  function submit() {
    const booking = bookings.find((b) => b.allocation.id === activity);
    const label = type === "add" ? activity : (booking?.engagement?.name ?? activity);
    const res = submitScheduleRequest({
      practitionerId: p!.id, type, activity, label, fromWeek: from, toWeek: to, daysPerWeek: days, reason,
    });
    if (typeof res === "string") setMsg({ ok: false, text: res });
    else {
      setMsg({ ok: true, text: `${res.id} sent to your Resource Manager. Your schedule changes only once it's approved.` });
      setReason("");
    }
  }

  function changeType(t: ChangeType) {
    setType(t);
    const first = bookings[0];
    if (t === "add") setActivity("Learning");
    else if (first) {
      setActivity(first.allocation.id);
      setFrom(Math.max(0, first.allocation.startWeek));
      setTo(Math.min(weeks.length - 1, first.allocation.endWeek));
      setDays(Math.max(1, Math.round(first.allocation.percent / 20)));
    }
  }

  return (
    <AppShell title="My Schedule" description="Your next 13 weeks. Changes you propose go to your Resource Manager for approval.">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My next 13 weeks — days per week</CardTitle>
            <CardDescription className="flex flex-wrap gap-3">
              <Legend className="bg-primary" label="Client (committed)" />
              <Legend className="bg-primary/40" label="Soft-booked" />
              <Legend className="bg-warning" label="Leave" />
              <Legend className="bg-secondary" label="Free" />
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <div className="flex min-w-[640px] gap-1">
              {grid.map((c) => (
                <div key={c.week} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-32 w-full flex-col-reverse overflow-hidden rounded bg-secondary">
                    <div className="bg-primary" style={{ height: `${(c.client / 5) * 100}%` }} />
                    <div className="bg-primary/40" style={{ height: `${(c.softBooked / 5) * 100}%` }} />
                    <div className="bg-warning" style={{ height: `${(c.leave / 5) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{wk(c.week)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Propose a schedule change</CardTitle>
              <CardDescription>You can't remove a booking yourself — raise a removal request instead.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Field label="Change">
                <Select value={type} onValueChange={(v) => changeType(v as ChangeType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="add">Add a booking</SelectItem>
                    <SelectItem value="edit" disabled={!bookings.length}>Edit dates or days</SelectItem>
                    <SelectItem value="remove" disabled={!bookings.length}>Request removal</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Activity">
                <Select value={activity} onValueChange={setActivity}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {type === "add"
                      ? ADD_KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)
                      : bookings.map((b) => (
                          <SelectItem key={b.allocation.id} value={b.allocation.id}>
                            {b.engagement?.name ?? b.allocation.engagementId} ({wk(Math.max(0, b.allocation.startWeek))}–{wk(Math.min(12, b.allocation.endWeek))})
                          </SelectItem>
                        ))}
                  </SelectContent>
                </Select>
              </Field>
              {type !== "remove" && (
                <div className="grid grid-cols-3 gap-2">
                  <Field label="From week"><WeekSelect value={from} onChange={setFrom} /></Field>
                  <Field label="To week"><WeekSelect value={to} onChange={setTo} /></Field>
                  <Field label="Days / week">
                    <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{[1, 2, 3, 4, 5].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                </div>
              )}
              <Field label="Reason (required)">
                <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={400} />
              </Field>
              {msg && <p className={cn("text-xs", msg.ok ? "text-muted-foreground" : "text-destructive")}>{msg.text}</p>}
              <Button onClick={submit} disabled={!reason.trim()}>Submit to Resource Manager</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">My requests</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {requests.length === 0 && <p className="text-muted-foreground">No requests yet.</p>}
              {requests.map((r) => (
                <div key={r.id} className="rounded-md border p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{r.id} · {TYPE_LABEL[r.type]} — {r.label}</span>
                    <Badge variant={r.state === "declined" ? "destructive" : r.state === "approved" ? "secondary" : "outline"}>
                      {r.state === "pending" ? "With Resource Manager" : r.state}
                    </Badge>
                  </div>
                  {r.decisionRationale && <p className="mt-1 text-xs text-muted-foreground">{r.decidedBy}: “{r.decisionRationale}”</p>}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return <span className="inline-flex items-center gap-1 text-xs"><span className={cn("size-2.5 rounded-sm", className)} />{label}</span>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><Label className="text-xs">{label}</Label>{children}</div>;
}

function WeekSelect({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger><SelectValue /></SelectTrigger>
      <SelectContent>{weeks.map((w) => <SelectItem key={w.index} value={String(w.index)}>{w.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

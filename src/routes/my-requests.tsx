import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getMyApplications, getSelf, useSelfServiceVersion } from "@/data/practitioner-self";
import { getSkillSubmissions, useSkillSubmissionsVersion } from "@/data/practitioner-extras";
import { getRoleQueue, getDecision, useRoleFillVersion } from "@/data/role-fill";
import { getScheduleRequests, useScheduleRequestsVersion } from "@/data/schedule-requests";
import { opportunities } from "@/data/seed";

export const Route = createFileRoute("/my-requests")({
  component: MyRequestsPage,
  head: () => ({
    meta: [
      { title: "My Requests · Atlas Resourcing" },
      { name: "description", content: "Everything you have asked for, and everything Atlas has proposed for you." },
      { property: "og:title", content: "My Requests · Atlas Resourcing" },
      { property: "og:description", content: "One tracker for your requests and proposals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

interface Row { ref: string; type: string; text: string; raised: string; routed: string; status: string; decision?: string }

function MyRequestsPage() {
  useSelfServiceVersion(); useSkillSubmissionsVersion(); useRoleFillVersion(); useScheduleRequestsVersion();
  const p = getSelf();
  if (!p) return <AppShell title="My Requests" description=""><p className="text-sm">Profile not found.</p></AppShell>;
  const date = (s: string) => new Date(s).toLocaleDateString();
  const rows: Row[] = [
    ...getScheduleRequests(p.id).map((r) => ({
      ref: r.id, type: "Schedule change", text: r.label, raised: date(r.raisedAt), routed: "Resource Manager",
      status: r.state === "pending" ? "Pending" : r.state === "approved" ? "Approved" : "Declined",
      ...(r.decisionRationale ? { decision: `${r.decidedBy}: “${r.decisionRationale}”` } : {}),
    })),
    ...getSkillSubmissions(p.id).map((s) => ({
      ref: s.id, type: s.kind === "skill" ? "Skill update" : "Profile update", text: s.skill, raised: date(s.raisedAt), routed: "Resource Manager",
      status: s.state === "pending" ? "Pending" : s.state === "verified" ? "Verified" : "Declined",
    })),
    ...getMyApplications(p.id).map((a) => ({
      ref: a.id, type: "Application", text: opportunities.find((o) => o.id === a.opportunityId)?.name ?? a.opportunityId, raised: date(a.timestamp), routed: "Resource Manager",
      status: a.status === "pending" ? "Pending" : "Reviewed",
    })),
    ...getRoleQueue().filter((d) => getDecision(d.id)?.practitionerId === p.id).map((d) => {
      const dec = getDecision(d.id)!;
      return { ref: d.id, type: "Atlas proposal", text: `${d.opportunity.name} — ${d.grade}${dec.upskill ? " (with upskill plan)" : ""}`, raised: date(dec.timestamp), routed: "Engagement Partner", status: "Awaiting confirmation" };
    }),
  ];
  return (
    <AppShell title="My Requests" description="Every request is decided by a named person with a written rationale. Atlas never changes your schedule or profile on its own.">
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">{["Ref", "Type", "Request", "Raised", "Routed to", "Status", "Decision"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Nothing yet.</td></tr>}
              {rows.map((r) => (
                <tr key={r.type + r.ref} className="border-b last:border-0">
                  <td className="p-3 font-mono text-xs">{r.ref}</td><td className="p-3">{r.type}</td><td className="p-3">{r.text}</td>
                  <td className="p-3 text-muted-foreground">{r.raised}</td><td className="p-3">{r.routed}</td>
                  <td className="p-3"><Badge variant={r.status === "Declined" ? "destructive" : "outline"} className="font-normal">{r.status}</Badge></td>
                  <td className="p-3 text-xs text-muted-foreground">{r.decision ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </AppShell>
  );
}

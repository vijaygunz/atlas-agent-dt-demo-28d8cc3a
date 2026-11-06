import { ObjectThread } from "@/components/collab/object-thread";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { DrilldownRequestsPanel } from "@/components/pursuit/drilldown-requests-panel";
import { PackValidationPanel } from "@/components/pursuit/pack-validation-panel";
import { EmApprovals } from "@/components/em/em-approvals";
import { useSession } from "@/data/session";
import { ApprovalItemCard } from "@/components/pm/approval-item-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INBOX_TYPES, type InboxItemType } from "@/data/approvals";
import { getInboxDecision, getInboxItems, useInboxVersion } from "@/data/inbox-store";
import { Badge } from "@/components/ui/badge";
import { displayInboxType } from "@/data/role-labels";
import { ShiftGroupApprovals } from '@/components/rm/shift-engagement';
import { PursuitSupportApprovals } from '@/components/partner/partner-views';

export const Route = createFileRoute("/approvals")({
  component: ApprovalsPage,
  head: () => ({
    meta: [
      { title: "Approvals | Atlas Resourcing" },
      {
        name: "description",
        content:
          "One inbox for every agent proposal: guardrail evidence, named approval chains and typed decisions with a mandatory rationale.",
      },
      { property: "og:title", content: "Approvals | Atlas Resourcing" },
      {
        property: "og:description",
        content:
          "Approve, amend, reject or escalate agent proposals with full guardrail and audit context.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Approvals | Atlas Resourcing" },
      {
        name: "twitter:description",
        content: "The shared approvals inbox for the Singapore practice.",
      },
    ],
  }),
});

type TabKey = "pending" | "decided" | "escalated";

function ApprovalsPage() {
  const session = useSession();
  if(session?.id==='partner')return <AppShell title="Approvals" description="Pursuit support · owning RM decisions"><ShiftGroupApprovals/><PursuitSupportApprovals/></AppShell>;
  if (session?.id === "engagement-manager") {
    return (
      <AppShell title="Approvals" description="Decisions inside your engagements. Every decision needs a written rationale and lands in the audit log.">
        <EmApprovals />
      </AppShell>
    );
  }
  return <InboxApprovalsPage />;
}

function InboxApprovalsPage() {
  const version = useInboxVersion();
  const [tab, setTab] = useState<TabKey>("pending");
  const [type, setType] = useState<InboxItemType | "all">("all");

  const items = useMemo(() => getInboxItems(), [version]);

  const byTab = useMemo(() => {
    const matchesType = (t: InboxItemType) => type === "all" || t === type;
    return {
      pending: items.filter((i) => i.status === "pending" && matchesType(i.type)),
      decided: items.filter(
        (i) =>
          (i.status === "approved" || i.status === "approved-with-change" || i.status === "rejected") &&
          matchesType(i.type),
      ),
      escalated: items.filter((i) => i.status === "escalated" && matchesType(i.type)),
    };
  }, [items, type]);

  const visible = byTab[tab];
  const pendingAll = items.filter((i) => i.status === "pending");
  const oldest = pendingAll.reduce<(typeof items)[number] | null>((o, i) => (!o || i.createdAt < o.createdAt ? i : o), null);
  const oldestDays = oldest ? Math.max(0, Math.floor((Date.now() - new Date(oldest.createdAt).getTime()) / 864e5)) : 0;
  const weekAgo = Date.now() - 7 * 864e5;
  const recent = items
    .map((i) => ({ item: i, d: getInboxDecision(i.id) }))
    .filter((x) => x.d && x.d.decision !== "escalate")
    .sort((a, b) => b.d!.decidedAt.localeCompare(a.d!.decidedAt));
  const thisWeek = recent.filter((x) => new Date(x.d!.decidedAt).getTime() >= weekAgo);
  const approvedWeek = thisWeek.filter((x) => x.d!.decision !== "reject").length;

  return (
    <AppShell
      title="Approvals"
      description="One inbox for both personas. Every decision needs a written rationale and lands in the audit log."
    >
      <DrilldownRequestsPanel />
      <ShiftGroupApprovals/><PursuitSupportApprovals />
      <PackValidationPanel />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Card className="shadow-card"><CardHeader><CardDescription>Pending</CardDescription><CardTitle className="text-2xl">{pendingAll.length}</CardTitle></CardHeader></Card>
        <Card className="shadow-card"><CardHeader><CardDescription>Oldest item</CardDescription><CardTitle className="text-2xl">{oldest ? `${oldestDays} days` : "—"}</CardTitle>{oldest ? <p className="truncate text-xs text-muted-foreground">{oldest.title}</p> : null}</CardHeader></Card>
        <Card className="shadow-card"><CardHeader><CardDescription>Decided this week</CardDescription><CardTitle className="text-2xl">{thisWeek.length}</CardTitle><p className="text-xs text-muted-foreground">Approved ({approvedWeek}) / Rejected ({thisWeek.length - approvedWeek})</p></CardHeader></Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
          <TabsList>
            <TabsTrigger value="pending">Pending ({byTab.pending.length})</TabsTrigger>
            <TabsTrigger value="decided">Decided ({byTab.decided.length})</TabsTrigger>
            <TabsTrigger value="escalated">Escalated ({byTab.escalated.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Type</span>
          <Select value={type} onValueChange={(v) => setType(v as InboxItemType | "all")}>
            <SelectTrigger className="w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {INBOX_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {displayInboxType(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {visible.map((item) => (
          <div key={item.id} className="space-y-2">
            <ApprovalItemCard item={item} />
            <ObjectThread objKey={`approval:${item.id}`} label={item.title} />
          </div>
        ))}
        {visible.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Nothing in this tab for the selected type.
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card className="mt-6 shadow-card">
        <CardHeader><CardTitle className="text-base">Recent decisions</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {recent.length === 0 ? <p className="text-sm text-muted-foreground">No decisions yet.</p> : (
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr className="border-b"><th className="py-2 font-medium">Decision</th><th className="font-medium">Item</th><th className="font-medium">Decision-maker</th><th className="font-medium">Rationale</th><th className="font-medium">When</th></tr></thead>
              <tbody>
                {recent.slice(0, 8).map(({ item, d }) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="py-2"><Badge variant={d!.decision === "reject" ? "destructive" : "secondary"}>{d!.decision === "reject" ? "Rejected" : "Approved"}</Badge></td>
                    <td>{item.title}</td><td>{d!.decidedBy}</td>
                    <td className="text-muted-foreground">“{d!.rationale}”</td>
                    <td className="text-xs text-muted-foreground">{new Date(d!.decidedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}

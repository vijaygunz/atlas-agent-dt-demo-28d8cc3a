import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { ApprovalItemCard } from "@/components/pm/approval-item-card";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INBOX_TYPES, type InboxItemType } from "@/data/approvals";
import { getInboxItems, useInboxVersion } from "@/data/inbox-store";
import { displayInboxType } from "@/data/role-labels";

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

  return (
    <AppShell
      title="Approvals"
      description="One inbox for both personas. Every decision needs a written rationale and lands in the audit log."
    >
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
          <ApprovalItemCard key={item.id} item={item} />
        ))}
        {visible.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Nothing in this tab for the selected type.
            </CardContent>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}

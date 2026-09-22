import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { ApprovalItemCard } from "@/components/pm/approval-item-card";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getEscalatedApprovals } from "@/data/approvals";
import { getRegionalInboxItems, useInboxVersion } from "@/data/inbox-store";
import { practitioners } from "@/data/seed";

export const Route = createFileRoute("/escalated-approvals")({
  component: EscalatedApprovalsPage,
  head: () => ({ meta: [
    { title: "Escalated Approvals · Atlas Resourcing" },
    { name: "description", content: "Regional approvals for senior confirmations and resourcing guardrail exceptions." },
    { property: "og:title", content: "Escalated Approvals · Atlas Resourcing" },
    { property: "og:description", content: "Regional sign-off queue with guardrail evidence and mandatory decision rationale." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

function EscalatedApprovalsPage() {
  const version = useInboxVersion();
  const items = useMemo(() => getEscalatedApprovals(getRegionalInboxItems()).filter((item) => item.status === "pending" || item.status === "escalated"), [version]);
  return <AppShell title="Escalated Approvals" description="Manager-grade confirmations and guardrail exceptions requiring regional sign-off across AP."><div className="space-y-4">{items.map((item) => { const person = practitioners.find((entry) => entry.id === item.practitionerId); return <section key={item.id} className="space-y-2"><div className="flex flex-wrap items-center gap-2 px-1"><Badge variant="outline">{person?.country ?? "AP"}</Badge><span className="text-xs text-muted-foreground">Raised by {person?.practiceManager ?? "Offering Lead"}</span></div><ApprovalItemCard item={item} /></section>; })}{items.length === 0 ? <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">No regional escalations are awaiting sign-off.</CardContent></Card> : null}</div></AppShell>;
}
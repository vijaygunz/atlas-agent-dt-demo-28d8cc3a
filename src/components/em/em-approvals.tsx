import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { decideEmApproval, getEmApprovals, getEmEngagements, getEmRequests, useEmVersion, type EmApproval } from "@/data/em";

const STATUS: Record<EmApproval["status"], string> = {
  pending: "Awaiting you",
  approved: "Approved",
  declined: "Declined",
  "awaiting-partner": "With Client Partner",
};

export function EmApprovals() {
  useEmVersion();
  const items = getEmApprovals();
  const requests = getEmRequests();
  const engName = new Map(getEmEngagements().map((e) => [e.id, `${e.client} · ${e.name}`]));

  return (
    <div className="space-y-6">
      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Approvals in your engagements</CardTitle>
          <CardDescription>
            You can decide items inside your five engagements. Margin-floor exceptions go to the Client Partner.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.map((a) => (
            <ApprovalRow key={a.id} item={a} engagement={engName.get(a.engagementId) ?? ""} />
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="text-base">Requests you sent</CardTitle>
          <CardDescription>Sent to the Resource Manager from Staffing Risks.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {requests.length === 0 && <p className="text-sm text-muted-foreground">No requests yet.</p>}
          {requests.map((r) => (
            <div key={r.id} className="rounded-md border border-border p-3 text-sm">
              <p>{r.text}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {engName.get(r.engagementId)} · {new Date(r.createdAt).toLocaleString("en-SG")}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ApprovalRow({ item, engagement }: { item: EmApproval; engagement: string }) {
  const [rationale, setRationale] = useState("");
  const canDecide = item.authority === "em" && item.status === "pending";
  function decide(status: "approved" | "declined") {
    if (!rationale.trim()) {
      toast.error("Add a short rationale first");
      return;
    }
    if (decideEmApproval(item.id, status, rationale)) toast.success(status === "approved" ? "Approved" : "Declined");
  }
  return (
    <div className="rounded-md border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{item.title}</p>
          <p className="text-xs text-muted-foreground">{engagement}</p>
        </div>
        <Badge variant={item.status === "pending" ? "default" : "outline"}>{STATUS[item.status]}</Badge>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{item.detail}</p>
      {item.rationale && <p className="mt-2 text-sm">Rationale: {item.rationale}</p>}
      {canDecide && (
        <div className="mt-3 space-y-2">
          <Textarea
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            placeholder="Rationale (required)"
            aria-label="Rationale"
            rows={2}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => decide("approved")}>Approve</Button>
            <Button size="sm" variant="outline" onClick={() => decide("declined")}>Decline</Button>
          </div>
        </div>
      )}
    </div>
  );
}

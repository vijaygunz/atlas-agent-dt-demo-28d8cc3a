import { CrossBorderSearch } from "@/components/pm/cross-border-search";
import { ObjectThread } from "@/components/collab/object-thread";
import { OfflineChecklist } from "@/components/collab/offline-checklist";
import { requestSteps } from "@/data/collab-steps";
import { useCollabVersion } from "@/data/collab";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PersonLink } from "@/components/people/person-link";
import { ClearanceDisclaimer } from "@/components/pm/clearance-disclaimer";
import { ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { CandidateCard, FactorBars } from "@/components/pm/candidate-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dateFromWeekIndex } from "@/data/request";
import { weekRange } from '@/data/calendar';
import {
  getHold,
  getRequests,
  placeSoftHold,
  releaseSoftHold,
  useRequestVersion,
} from "@/data/request-store";
import { buildShortlist, DAY_RATE, type ShortlistCandidate } from "@/data/shortlist";
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

export const Route = createFileRoute("/shortlists")({
  component: ShortlistsPage,
  validateSearch: (search: Record<string, unknown>) => ({
    request: typeof search["request"] === "string" ? (search["request"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shortlists | Atlas Resourcing" },
      {
        name: "description",
        content:
          "Ranked candidate shortlists with plain-language fit explanations, independence filtering, soft-bookings and side-by-side comparison.",
      },
      { property: "og:title", content: "Shortlists | Atlas Resourcing" },
      {
        property: "og:description",
        content: "Named candidates ranked by fit, with the reasoning shown in plain language.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Shortlists | Atlas Resourcing" },
      {
        name: "twitter:description",
        content: "Atlas shortlists for engagement partners, with independence filtering built in.",
      },
    ],
  }),
});

function CompareDialog({
  pair,
  onClose,
}: {
  pair: ShortlistCandidate[];
  onClose: () => void;
}) {
  return (
    <Dialog open={pair.length === 2} onOpenChange={(o) => (o ? null : onClose())}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Side-by-side comparison</DialogTitle>
          <DialogDescription>
            The same four factors for both candidates, with the wording Atlas used.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-6 md:grid-cols-2">
          {pair.map((c) => (
            <div key={c.practitioner.id} className="space-y-3">
              <div>
                <p className="font-semibold"><PersonLink id={c.practitioner.id} from="shortlist">{c.practitioner.name}</PersonLink></p>
                <p className="text-xs text-muted-foreground">
                  {c.practitioner.grade} · {c.practitioner.capability}
                </p>
              </div>
              <FactorBars candidate={c} />
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between border-b border-border/60 pb-1">
                  <dt className="text-muted-foreground">Day rate</dt>
                  <dd>S${DAY_RATE[c.practitioner.grade].toLocaleString("en-SG")}</dd>
                </div>
                <div className="flex justify-between border-b border-border/60 pb-1">
                  <dt className="text-muted-foreground">Cost to project</dt>
                  <dd>S${c.costToProject.toLocaleString("en-SG")}</dd>
                </div>
                <div className="flex justify-between border-b border-border/60 pb-1">
                  <dt className="text-muted-foreground">Prior client work</dt>
                  <dd>{c.priorClientWork ? "Yes" : "No"}</dd>
                </div>
                <div className="flex justify-between border-b border-border/60 pb-1">
                  <dt className="text-muted-foreground">Weeks clear at the requested effort</dt>
                  <dd>{c.weeksFree}</dd>
                </div>
              </dl>
              <p className="text-xs leading-relaxed text-muted-foreground">{c.summary}</p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ShortlistsPage() {
  const version = useRequestVersion();
  useCollabVersion();
  const search = Route.useSearch();
  const requests = useMemo(() => getRequests(), [version]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [includeOthers,setIncludeOthers]=useState(false);

  const activeId = selectedId ?? search.request ?? requests[0]?.id ?? null;
  const request = requests.find((r) => r.id === activeId) ?? null;

  // Built once per request: placing a soft-booked must not reshuffle the list.
  const result = useMemo(() => (request ? buildShortlist(request,{includeOtherTeams:includeOthers}) : null), [request,includeOthers]);

  const comparePair =
    result?.candidates.filter((c) => compare.includes(c.practitioner.id)) ?? [];

  if (!request || !result) {
    return (
      <AppShell
        title="Shortlists"
        description="Ranked candidates for each resource request, with the reasoning shown in plain language."
      >
        <Card className="shadow-card">
          <CardContent className="space-y-4 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No requests yet. Raise one and Atlas will build a shortlist straight away.
            </p>
            <Button asChild>
              <Link to="/request">Request resources</Link>
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Shortlists"
      description="Named candidates ranked by fit, with a plain-language explanation instead of a hidden score."
    >
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Request</p>
          <Select value={request.id} onValueChange={(v) => { setSelectedId(v); setCompare([]); }}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {requests.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" asChild>
          <Link to="/request">New request</Link>
        </Button>
      </div>

      <Card className="mb-6 shadow-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle>{request.title}</CardTitle>
            <Badge variant="secondary" className="font-normal">
              {request.source}
            </Badge>
          </div>
          <CardDescription>
            {request.client} · {request.capability} · {request.grade} ·{" "}
            {request.clearance !== "None" ? "clearance requirement applies · " : ""}
            {request.onsiteDays} on-site day(s) a week · {request.effortPct}% {request.effortProfile} ·
            {weekRange(request.startWeek,request.endWeek)}
          </CardDescription>
        </CardHeader>
        {request.skills.length ? (
          <CardContent className="flex flex-wrap gap-1.5 pt-0">
            {request.skills.map((s) => (
              <Badge key={s} variant="outline" className="font-normal">
                {s}
              </Badge>
            ))}
          </CardContent>
        ) : null}
      </Card>

      <div className="mb-6 space-y-2">
        <OfflineChecklist objKey={`request:${request.id}`} label={request.title} steps={requestSteps(request.id)} />
        <ObjectThread objKey={`request:${request.id}`} label={request.title} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        {!!request.sourceTeamIds?.length&&<label className="flex items-center gap-2 text-sm"><Switch checked={includeOthers} onCheckedChange={setIncludeOthers}/>Include other teams · {result.outsideTeamCount??0} eligible matches outside source team</label>}
        <h2 className="text-lg font-semibold tracking-tight">Shortlist</h2>
        <Badge variant="secondary" className="font-normal">
          {result.candidates.length} candidates
        </Badge>
        {compare.length === 1 ? (
          <span className="text-xs text-muted-foreground">
            Select one more candidate to compare.
          </span>
        ) : null}
        {compare.length ? (
          <Button variant="ghost" size="sm" onClick={() => setCompare([])}>
            Clear comparison
          </Button>
        ) : null}
      </div>

      <div className="space-y-4">
        {result.candidates.map((c, ci) => {
          const hold = getHold(request.id, c.practitioner.id);
          return (
            <CandidateCard
              key={c.practitioner.id}
              candidate={c}
              tour={ci === 0}
              selected={compare.includes(c.practitioner.id)}
              holdExpiresAt={hold ? hold.expiresAt : null}
              evaluatedCount={result.evaluatedCount}
              rankedCount={result.rankedCount}
              onToggleCompare={() =>
                setCompare((prev) =>
                  prev.includes(c.practitioner.id)
                    ? prev.filter((id) => id !== c.practitioner.id)
                    : [...prev, c.practitioner.id].slice(-2),
                )
              }
              onSoftHold={() => {
                try{placeSoftHold({
                  request,
                  practitionerId: c.practitioner.id,
                  practitionerName: c.practitioner.name,
                });toast.success(`Source RM ${c.practitioner.resourceManager} notified`);}catch(error){toast.error(error instanceof Error?error.message:'Unable to place soft booking.');}
              }}
              onRelease={() => hold && releaseSoftHold(hold.id)}
            />
          );
        })}
        {result.candidates.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Nobody clears the bar for this request. Loosen the grade, skills or clearance.
            </CardContent>
          </Card>
        ) : null}
      </div>

      <CrossBorderSearch key={request.id} request={request} localCount={result.candidates.length} />

      {result.filteredOut.length ? (
        <Card className="mt-6 shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="size-4 text-destructive" /> Filtered out
            </CardTitle>
            <CardDescription>
              People Atlas removed before ranking, and why. Independence conflicts can never be
              proposed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {result.filteredOut.map((f) => (
              <div
                key={f.practitioner.id}
                className="flex flex-wrap items-center gap-3 rounded-md border border-border px-3 py-2"
              >
                <span className="text-sm font-medium"><PersonLink id={f.practitioner.id} from="shortlist">{f.practitioner.name}</PersonLink></span>
                <Badge
                  variant={f.category === "Independence" ? "destructive" : "secondary"}
                  className="font-normal"
                >
                  {f.category}
                </Badge>
                <span className="text-xs text-muted-foreground">{f.reason}</span>
              </div>
            ))}
            <ClearanceDisclaimer />
          </CardContent>
        </Card>
      ) : null}

      <CompareDialog pair={comparePair} onClose={() => setCompare([])} />
    </AppShell>
  );
}

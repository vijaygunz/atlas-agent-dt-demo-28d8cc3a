import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Pencil, RotateCcw } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  capabilitiesUnder,
  getHierarchy,
  moveOffering,
  movePortfolio,
  renameNode,
  resetHierarchy,
  useOrgVersion,
  type OrgLevel,
} from "@/data/org-hierarchy";
import { practitioners } from "@/data/seed";
import { isRmpCountry, type Capability } from "@/data/types";

export const Route = createFileRoute("/org-structure")({
  component: OrgStructurePage,
  head: () => ({
    meta: [
      { title: "Org structure · Atlas Resourcing" },
      {
        name: "description",
        content: "Rename and remap Business Units, Portfolios and Offerings used by scheduling and reports.",
      },
      { property: "og:title", content: "Org structure · Atlas Resourcing" },
      { property: "og:description", content: "Structural admin for the BU → Portfolio → Offering hierarchy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function headcount(caps: Capability[]) {
  return practitioners.filter((p) => isRmpCountry(p.country) && caps.includes(p.capability)).length;
}

function EditableName({ level, id, name }: { level: OrgLevel; id: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  if (!editing) {
    return (
      <span className="flex items-center gap-1.5">
        <span className="font-medium">{name}</span>
        <Button size="icon" variant="ghost" className="size-7" aria-label={`Rename ${name}`} onClick={() => { setValue(name); setEditing(true); }}>
          <Pencil className="size-3.5" />
        </Button>
      </span>
    );
  }
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => { e.preventDefault(); renameNode(level, id, value); setEditing(false); }}
    >
      <Input value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} className="h-8 w-56" autoFocus />
      <Button size="icon" type="submit" className="size-8" aria-label="Save name"><Check className="size-4" /></Button>
    </form>
  );
}

type Pending = { title: string; detail: string; apply: () => void } | null;

function OrgStructurePage() {
  const version = useOrgVersion();
  void version;
  const h = getHierarchy();
  const [pending, setPending] = useState<Pending>(null);

  function askMoveOffering(cap: Capability, toPf: string) {
    const off = h.offerings.find((o) => o.capability === cap)!;
    if (off.portfolioId === toPf) return;
    const to = h.portfolios.find((p) => p.id === toPf)!;
    const n = headcount([cap]);
    setPending({
      title: `Move ${off.name} to ${to.name}?`,
      detail: `${n} people will move into ${to.name} in Scheduling filters and the Reports rollup.`,
      apply: () => moveOffering(cap, toPf),
    });
  }

  function askMovePortfolio(pfId: string, toBu: string) {
    const pf = h.portfolios.find((p) => p.id === pfId)!;
    if (pf.buId === toBu) return;
    const to = h.businessUnits.find((b) => b.id === toBu)!;
    const n = headcount(capabilitiesUnder("portfolio", pfId));
    setPending({
      title: `Move ${pf.name} to ${to.name}?`,
      detail: `${n} people will move into ${to.name} in Scheduling filters and the Reports rollup.`,
      apply: () => movePortfolio(pfId, toBu),
    });
  }

  return (
    <AppShell title="Org structure" description="Business Unit → Portfolio → Offering. Changes apply straight away to Scheduling and Reports.">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/scheduling"><ArrowLeft className="size-4" /> Back to Scheduling</Link>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPending({ title: "Restore the default structure?", detail: "All renames and moves will be undone.", apply: resetHierarchy })}
        >
          <RotateCcw className="size-4" /> Restore defaults
        </Button>
      </div>

      <div className="space-y-6">
        {h.businessUnits.map((bu) => {
          const pfs = h.portfolios.filter((p) => p.buId === bu.id);
          return (
            <Card key={bu.id}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Badge variant="secondary">BU</Badge>
                  <EditableName level="bu" id={bu.id} name={bu.name} />
                </CardTitle>
                <CardDescription>{headcount(capabilitiesUnder("bu", bu.id))} people across Core AP</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {pfs.length === 0 ? <p className="text-sm text-muted-foreground">No portfolios in this BU.</p> : null}
                {pfs.map((pf) => (
                  <div key={pf.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Badge variant="outline">Portfolio</Badge>
                        <EditableName level="portfolio" id={pf.id} name={pf.name} />
                      </span>
                      <Select value={pf.buId} onValueChange={(v) => askMovePortfolio(pf.id, v)}>
                        <SelectTrigger className="h-8 w-60" aria-label={`BU for ${pf.name}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {h.businessUnits.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <ul className="mt-3 divide-y divide-border">
                      {h.offerings.filter((o) => o.portfolioId === pf.id).map((o) => (
                        <li key={o.capability} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <span className="flex flex-wrap items-center gap-2 text-sm">
                            <EditableName level="offering" id={o.capability} name={o.name} />
                            <span className="text-xs text-muted-foreground">
                              Capability: {o.capability} · {headcount([o.capability])} people
                            </span>
                          </span>
                          <Select value={o.portfolioId} onValueChange={(v) => askMoveOffering(o.capability, v)}>
                            <SelectTrigger className="h-8 w-60" aria-label={`Portfolio for ${o.name}`}><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {h.portfolios.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
            <AlertDialogDescription>{pending?.detail}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { pending?.apply(); setPending(null); }}>Apply change</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

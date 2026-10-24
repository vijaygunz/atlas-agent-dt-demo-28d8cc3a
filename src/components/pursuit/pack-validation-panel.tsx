import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { pmNotifications } from "@/data/pursuit-holds";
import { decideSection, packStore, pendingSections, type PackSection, type ResponsePack } from "@/data/response-packs";
import { useSession } from "@/data/session";

/** Practice Manager (Offering Lead): validate response-pack figures and see pursuit notices. */
export function PackValidationPanel() {
  packStore.useVersion();
  pmNotifications.useVersion();
  const session = useSession();
  if (session?.id !== "practice-manager") return null;
  const packs = packStore.all().filter((p) => p.sentForValidation && pendingSections(p).length);
  const notes = pmNotifications.all().filter((n) => !n.read);
  if (!packs.length && !notes.length) return null;
  const by = `${session.name} (${session.role})`;
  return (
    <Card className="mb-5 shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Pursuit validation and notices</CardTitle>
        <CardDescription>Confirm capability numbers for response packs. This replaces the email-and-call loop.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {notes.map((n) => (
          <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 p-2 text-sm">
            <span>{n.text}</span>
            <Button size="sm" variant="ghost" onClick={() => pmNotifications.set(pmNotifications.all().map((x) => (x.id === n.id ? { ...x, read: true } : x)))}>Dismiss</Button>
          </div>
        ))}
        {packs.map((p) => <PackRows key={p.ref} pack={p} by={by} />)}
      </CardContent>
    </Card>
  );
}

function PackRows({ pack, by }: { pack: ResponsePack; by: string }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{pack.ref} · {pack.pursuitId}</p>
      {pendingSections(pack).map((s) => <SectionRow key={s.key} pack={pack} s={s} by={by} />)}
    </div>
  );
}

function SectionRow({ pack, s, by }: { pack: ResponsePack; s: PackSection; by: string }) {
  const [mode, setMode] = useState<"change" | "reject" | null>(null);
  const [val, setVal] = useState("");
  return (
    <div className="space-y-2 rounded-md border border-border p-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{s.label} <Badge variant="outline">{s.strict}–{s.broad} people</Badge> <span className="font-mono text-xs text-muted-foreground">[{s.queryRef}]</span></span>
        <span className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => decideSection(pack.ref, s.key, "confirm", by)}>Confirm</Button>
          <Button size="sm" variant="outline" onClick={() => setMode("change")}>Confirm with change</Button>
          <Button size="sm" variant="outline" onClick={() => setMode("reject")}>Reject</Button>
        </span>
      </div>
      {mode && (
        <div className="flex gap-2">
          <Input type={mode === "change" ? "number" : "text"} value={val} onChange={(e) => setVal(e.target.value)} placeholder={mode === "change" ? "Corrected headcount" : "Reason (required)"} />
          <Button size="sm" disabled={!val.trim()} onClick={() => {
            if (mode === "change") decideSection(pack.ref, s.key, "confirm-with-change", by, Number(val));
            else decideSection(pack.ref, s.key, "reject", by, undefined, val.trim());
          }}>Submit</Button>
        </div>
      )}
    </div>
  );
}

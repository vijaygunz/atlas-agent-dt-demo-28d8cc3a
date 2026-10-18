import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getSelf } from "@/data/practitioner-self";
import {
  getDraftedProfileUpdate,
  getMySkills,
  getPlacementMatch,
  getSkillSubmissions,
  SKILL_LEVELS,
  submitSkill,
  useSkillSubmissionsVersion,
  type SkillLevel,
} from "@/data/practitioner-extras";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-skills")({
  component: MySkillsPage,
  head: () => ({
    meta: [
      { title: "My Skills · Atlas Resourcing" },
      { name: "description", content: "Your skills, verification status, placement match and skill updates." },
      { property: "og:title", content: "My Skills · Atlas Resourcing" },
      { property: "og:description", content: "Keep your skills current and see how you match your proposed placement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function MySkillsPage() {
  useSkillSubmissionsVersion();
  const p = getSelf();
  const [skill, setSkill] = useState("");
  const [level, setLevel] = useState<SkillLevel>("Intermediate");
  const [evidence, setEvidence] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!p) return <AppShell title="My Skills" description=""><p className="text-sm">Profile not found.</p></AppShell>;

  const skills = getMySkills(p);
  const match = getPlacementMatch(p);
  const draft = getDraftedProfileUpdate(p);
  const subs = getSkillSubmissions(p.id);
  const draftDone = subs.some((s) => s.kind === "profile-update");

  return (
    <AppShell title="My Skills & Profile" description="Self-declared skills are used for matching but flagged until an engagement leader verifies them.">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">My skills</CardTitle>
            <CardDescription>Full CV is held by your Resource Manager</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b"><th className="py-2 font-medium">Skill</th><th className="font-medium">Level</th><th className="font-medium">Last used</th><th className="font-medium">Basis</th></tr>
              </thead>
              <tbody>
                {skills.map((s) => (
                  <tr key={s.skill} className="border-b last:border-0">
                    <td className="py-2 font-medium">{s.skill}</td>
                    <td>{s.level}</td>
                    <td className="text-muted-foreground">{s.lastUsed}</td>
                    <td><Badge variant={s.basis === "Self-declared" ? "outline" : "secondary"} className="font-normal">{s.basis}</Badge></td>
                  </tr>
                ))}
                {subs.filter((s) => s.kind === "skill").map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2 font-medium">{s.skill}</td>
                    <td>{s.level}</td>
                    <td className="text-muted-foreground">—</td>
                    <td><Badge variant="outline" className="font-normal">{s.state === "pending" ? "Awaiting verification" : s.state}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Match to my best open role</CardTitle>
            {match && <CardDescription>{match.demand.opportunity.name} · {match.demand.grade}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {!match ? <p className="text-muted-foreground">No open roles in your market.</p> : (
              <>
                <div className={cn("text-3xl font-semibold", match.match >= 90 ? "text-success" : "text-warning")}>{match.match}%</div>
                <p>You have: {match.have.join(", ") || "—"}</p>
                {match.missing.length > 0 && <p className="text-muted-foreground">Gaps: {match.missing.join(", ")}</p>}
              </>
            )}
          </CardContent>
        </Card>

        {draft && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile update drafted by Atlas</CardTitle>
              <CardDescription>Confirm it before the engagement ends</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="rounded-md bg-secondary/60 p-2">{draft.text}</p>
              <Button
                size="sm"
                disabled={draftDone}
                onClick={() => submitSkill(p.id, draft.engagement, "Advanced", draft.text, "profile-update")}
              >
                {draftDone ? "Sent for verification" : "Confirm and send"}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Add or update a skill</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label className="text-xs">Skill</Label><Input value={skill} onChange={(e) => setSkill(e.target.value)} maxLength={60} /></div>
              <div className="space-y-1">
                <Label className="text-xs">Level</Label>
                <Select value={level} onValueChange={(v) => setLevel(v as SkillLevel)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SKILL_LEVELS.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1"><Label className="text-xs">Evidence (required)</Label><Textarea value={evidence} onChange={(e) => setEvidence(e.target.value)} maxLength={400} placeholder="Engagement, course or certification that shows this skill" /></div>
            {msg && <p className={cn("text-xs", msg.ok ? "text-muted-foreground" : "text-destructive")}>{msg.text}</p>}
            <Button
              disabled={!skill.trim() || !evidence.trim()}
              onClick={() => {
                const err = submitSkill(p.id, skill, level, evidence);
                if (err) setMsg({ ok: false, text: err });
                else { setMsg({ ok: true, text: "Sent for verification. Your profile updates once it's verified." }); setSkill(""); setEvidence(""); }
              }}
            >
              Submit for verification
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { Check, Lock } from "lucide-react";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { CvSection } from "@/components/rm/cv-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLEARANCE_DISCLAIMER } from "@/data/clearance";
import { getSelf, getSelfStatus, updateMyPreferences, useSelfServiceVersion } from "@/data/practitioner-self";
import { LANGUAGES, TRAVEL_PREFERENCES, WORK_PREFERENCES } from "@/data/rm-fields";
import { INDUSTRIES, type Industry, type Practitioner } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-profile")({
  component: MyProfilePage,
  head: () => ({
    meta: [
      { title: "My Profile · Atlas Resourcing" },
      { name: "description", content: "Your own practitioner record, with self-reported travel, work, industry and language preferences you can edit." },
      { property: "og:title", content: "My Profile · Atlas Resourcing" },
      { property: "og:description", content: "Review your record and keep your self-reported preferences up to date." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function Tags({ items }: { items: string[] }) {
  if (!items.length) return <span className="text-muted-foreground">None recorded</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((t) => <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>)}
    </div>
  );
}

function MyProfilePage() {
  const version = useSelfServiceVersion();
  void version;
  const p = getSelf();
  return (
    <AppShell title="My Profile" description="Your record as Atlas sees it. Preferences are yours to keep current.">
      {p ? <Profile p={p} /> : <p className="text-sm text-muted-foreground">Your profile could not be found.</p>}
    </AppShell>
  );
}

function Profile({ p }: { p: Practitioner }) {
  const status = getSelfStatus(p);
  const [travel, setTravel] = useState(p.travelPreference);
  const [work, setWork] = useState(p.workPreference);
  const [industry, setIndustry] = useState<Industry>(p.industryPreference);
  const [langs, setLangs] = useState<string[]>(p.languageSkills);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setSaved(false), [travel, work, industry, langs]);

  function toggleLang(l: string) {
    setLangs((cur) => (cur.includes(l) ? cur.filter((x) => x !== l) : [...cur, l]));
  }

  function save() {
    if (!langs.length) return setError("Keep at least one language.");
    setError(null);
    updateMyPreferences(p.id, { travelPreference: travel, workPreference: work, industryPreference: industry, languageSkills: langs });
    setSaved(true);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {p.name}
            <Lock className="size-3.5 text-muted-foreground" aria-hidden />
          </CardTitle>
          <CardDescription>Managed by your Offering Lead and Resource Manager — read-only here.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Grade">{p.grade}</Field>
          <Field label="Capability">{p.capability}</Field>
          <Field label="Skill set">{p.skillSet}</Field>
          <Field label="Product / platform">{p.product}</Field>
          <Field label="Career coach">{p.careerCoach}</Field>
          <Field label="Resource Manager">{p.resourceManager}</Field>
          <Field label="Current allocation">
            {status.currentPct}%{status.engagementName ? ` · ${status.engagementName}` : ""}
          </Field>
          <Field label="Clearance">
            <span className="text-muted-foreground">Held on file. {CLEARANCE_DISCLAIMER}</span>
          </Field>
          <div className="sm:col-span-2"><Field label="Skills"><Tags items={p.skills} /></Field></div>
          <div className="sm:col-span-2"><Field label="Certifications"><Tags items={p.certs} /></Field></div>
          <div className="sm:col-span-2"><Field label="CV"><CvSection practitionerId={p.id} name={p.name} /></Field></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My preferences</CardTitle>
          <CardDescription>Self-reported — changes save straight away, no approval needed.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Travel</Label>
            <Select value={travel} onValueChange={(v) => setTravel(v as typeof travel)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TRAVEL_PREFERENCES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Way of working</Label>
            <Select value={work} onValueChange={(v) => setWork(v as typeof work)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{WORK_PREFERENCES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Preferred industry</Label>
            <Select value={industry} onValueChange={(v) => setIndustry(v as Industry)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{INDUSTRIES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Languages</Label>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((l) => {
                const on = langs.includes(l);
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleLang(l)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs transition-colors",
                      on ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex items-center gap-3">
            <Button onClick={save}>Save preferences</Button>
            {saved ? <span className="flex items-center gap-1 text-sm text-primary"><Check className="size-4" /> Saved</span> : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

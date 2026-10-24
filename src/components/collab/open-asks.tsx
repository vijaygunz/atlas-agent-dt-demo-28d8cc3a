import { useState } from "react";

import { ObjectLink } from "@/components/collab/object-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { answerAsk, openAsksFor, useCollabVersion, type InfoAsk } from "@/data/collab";
import { useSession } from "@/data/session";

/** Home-page panel: open "Ask for information" items assigned to the signed-in persona. */
export function OpenAsks() {
  useCollabVersion();
  const session = useSession();
  if (!session) return null;
  const mine = openAsksFor(session.id);
  if (!mine.length) return null;
  return (
    <Card className="mb-6 shadow-card">
      <CardHeader>
        <CardTitle className="text-base">Questions waiting for you</CardTitle>
        <CardDescription>Answer here instead of by email; the reply posts into the object's thread.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">{mine.map((a) => <AskRow key={a.id} a={a} />)}</CardContent>
    </Card>
  );
}

function AskRow({ a }: { a: InfoAsk }) {
  const [v, setV] = useState("");
  const overdue = a.due < new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-2 rounded-md border border-border p-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><span className="font-medium">{a.question}</span> <span className="text-xs text-muted-foreground">from {a.fromName} · <ObjectLink objKey={a.objKey} className="underline-offset-4 hover:underline">{a.objLabel}</ObjectLink></span></span>
        <Badge variant={overdue ? "destructive" : "outline"}>Due {a.due}</Badge>
      </div>
      <div className="flex gap-2">
        <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Your answer" />
        <Button size="sm" disabled={!v.trim()} onClick={() => answerAsk(a.id, v.trim())}>Answer</Button>
      </div>
    </div>
  );
}

import { Bell, MessageSquareShare } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ObjectLink } from "@/components/collab/object-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { notifications, openAsksFor, useCollabVersion, type AppNotification } from "@/data/collab";
import type { PersonaId } from "@/data/session";
import { DEMO_PRACTITIONER_ID } from '@/data/session';
import { getRmView } from '@/data/rm-viewing';

type Item = { id: string; kind: AppNotification["kind"]; title: string; body: string; objKey: string; objLabel: string; createdAt: string; read: boolean; approvable?: boolean; isAsk?: boolean };

/** Bell: Needs my action / Mentions / Updates, with legacy pending approvals counted under action. */
export function NotificationCentre({ personaId, pendingApprovals }: { personaId: PersonaId; pendingApprovals: number }) {
  useCollabVersion();
  const [teams, setTeams] = useState<Item | null>(null);
  const mine = notifications.all().filter((n) => n.to === personaId&&(!n.recipientRmName||n.recipientRmName===getRmView().user?.name)&&(!n.recipientPractitionerId||n.recipientPractitionerId===DEMO_PRACTITIONER_ID));
  const askItems: Item[] = openAsksFor(personaId).map((a) => ({ id: a.id, kind: "action", title: `${a.fromName} asks: ${a.question}`, body: `Due ${a.due}`, objKey: a.objKey, objLabel: a.objLabel, createdAt: a.createdAt, read: false, isAsk: true }));
  const items: Item[] = [...askItems, ...mine];
  const by = (k: AppNotification["kind"]) => items.filter((i) => i.kind === k);
  const unread = items.filter((i) => !i.read).length + pendingApprovals;
  const markRead = (id: string) => notifications.set(notifications.all().map((n) => (n.id === id ? { ...n, read: true } : n)));

  const list = (xs: Item[], extra?: React.ReactNode) => (
    <div className="max-h-96 space-y-2 overflow-y-auto">
      {extra}
      {xs.length === 0 && !extra && <p className="py-6 text-center text-xs text-muted-foreground">Nothing here.</p>}
      {xs.map((n) => (
        <div key={n.id} className={`rounded-md border border-border p-2 text-sm ${n.read ? "opacity-70" : ""}`}>
          <ObjectLink objKey={n.objKey} onClick={() => markRead(n.id)} className="block hover:underline">
            <p className="font-medium leading-snug">{n.title}</p>
            <p className={n.id.startsWith('rfp-digest-')?'whitespace-normal text-xs text-muted-foreground':'truncate text-xs text-muted-foreground'}>{n.objLabel}{n.body && n.body !== n.objLabel ? ` · ${n.body}` : ""}</p>
          </ObjectLink>
          <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{new Date(n.createdAt).toLocaleString()}</span>
            <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setTeams(n)}><MessageSquareShare className="size-3" /> Teams preview</button>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className="relative inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground" aria-label={`${unread} notifications`}>
            <Bell className="size-4" />
            {unread > 0 && <Badge className="absolute -right-1 -top-1 h-4 min-w-4 justify-center rounded-full px-1 text-[10px]">{unread}</Badge>}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[360px] max-w-[92vw] p-3">
          <Tabs defaultValue="action">
            <TabsList className="mb-2 grid w-full grid-cols-3">
              <TabsTrigger value="action">Needs my action</TabsTrigger>
              <TabsTrigger value="mention">Mentions</TabsTrigger>
              <TabsTrigger value="update">Updates</TabsTrigger>
            </TabsList>
            <TabsContent value="action">
              {list(by("action"), pendingApprovals > 0 ? (
                <ObjectLink objKey="approval:inbox" className="block rounded-md border border-primary/40 bg-primary/5 p-2 text-sm hover:underline">{pendingApprovals} approvals pending in your inbox</ObjectLink>
              ) : undefined)}
            </TabsContent>
            <TabsContent value="mention">{list(by("mention"))}</TabsContent>
            <TabsContent value="update">{list(by("update"))}</TabsContent>
          </Tabs>
        </PopoverContent>
      </Popover>
      <Dialog open={!!teams} onOpenChange={(v) => !v && setTeams(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-sm">Microsoft Teams card preview (mock)</DialogTitle></DialogHeader>
          {teams && <TeamsCard n={teams} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TeamsCard({ n }: { n: Item }) {
  const preview = () => toast("Preview only — decisions need a rationale, so they open in Atlas.");
  return (
    <div className="rounded-md border border-border bg-card shadow-card">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs">
        <span className="size-2 rounded-full bg-primary" /> <span className="font-semibold">Atlas Resourcing</span>
        <span className="ml-auto capitalize text-muted-foreground">{n.isAsk ? "Ask" : n.kind}</span>
      </div>
      <div className="space-y-1 px-3 py-3 text-sm">
        <p className="font-semibold">{n.title}</p>
        <p className="text-xs text-muted-foreground">{n.objLabel}</p>
        {n.body && n.body !== n.objLabel && <p className="text-xs">{n.body}</p>}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border px-3 py-2">
        {(n.approvable || n.kind === "action") && !n.isAsk && <Button size="sm" onClick={preview}>Approve</Button>}
        <Button size="sm" variant="outline" onClick={preview}>Reply</Button>
        <Button size="sm" variant="outline" asChild><ObjectLink objKey={n.objKey}>Open in Atlas</ObjectLink></Button>
      </div>
    </div>
  );
}

import { HelpCircle, MessageSquare, Paperclip } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { askForInfo, postComment, threadFor, useCollabVersion } from "@/data/collab";
import { DEMO_PERSONAS, type PersonaId } from "@/data/session";

/** Collapsible discussion thread for any staffing object, with @mentions and asks. */
export function ObjectThread({ objKey, label, defaultOpen = false }: { objKey: string; label: string; defaultOpen?: boolean }) {
  useCollabVersion();
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const thread = threadFor(objKey);
  const humans = thread.filter((c) => !c.system).length;

  return (
    <div className="rounded-md border border-border">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <Button size="sm" variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          <MessageSquare className="size-4" /> Discussion
          <Badge variant="secondary" className="ml-1">{thread.length}</Badge>
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setAsking(true)}><HelpCircle className="size-4" /> Ask for information</Button>
        {humans === 0 && thread.length > 0 && <span className="text-xs text-muted-foreground">Status updates only</span>}
      </div>
      {open && (
        <div className="space-y-2 border-t border-border p-3">
          {thread.length === 0 && <p className="text-xs text-muted-foreground">No discussion yet. Status changes appear here automatically.</p>}
          {thread.map((c) => (
            <div key={c.id} className={c.system ? "text-xs text-muted-foreground" : "rounded-md bg-muted/40 p-2 text-sm"}>
              <span className="font-medium">{c.system ? "● Atlas" : c.authorName}</span>
              <span className="ml-2 text-[11px] text-muted-foreground">{new Date(c.createdAt).toLocaleString()}</span>
              <p className={c.system ? "" : "mt-0.5 whitespace-pre-wrap"}>{c.text}</p>
              {c.attachments.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">{c.attachments.map((f) => <Badge key={f} variant="outline"><Paperclip className="mr-1 size-3" />{f}</Badge>)}</div>
              )}
            </div>
          ))}
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Reply… type @Kevin, @Lisa, @Sarah to mention" rows={2} />
          <div className="flex flex-wrap items-center gap-1">
            {DEMO_PERSONAS.map((p) => (
              <button key={p.id} type="button" className="rounded-full border border-border px-2 py-0.5 text-[11px] hover:bg-muted" onClick={() => setText((t) => `${t}${t && !t.endsWith(" ") ? " " : ""}@${p.name.split(" ")[0]} `)}>
                @{p.name.split(" ")[0]}
              </button>
            ))}
          </div>
          {files.length > 0 && <div className="flex flex-wrap gap-1">{files.map((f) => <Badge key={f} variant="outline">{f}</Badge>)}</div>}
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setFiles([...files, `attachment-${files.length + 1}.pdf`])}>
              <Paperclip className="size-4" /> Attach (placeholder)
            </Button>
            <Button size="sm" className="ml-auto" disabled={!text.trim()} onClick={() => { postComment(objKey, label, text.trim(), files); setText(""); setFiles([]); }}>Post</Button>
          </div>
        </div>
      )}
      <AskDialog open={asking} onOpenChange={setAsking} objKey={objKey} label={label} />
    </div>
  );
}

function AskDialog({ open, onOpenChange, objKey, label }: { open: boolean; onOpenChange: (v: boolean) => void; objKey: string; label: string }) {
  const [q, setQ] = useState("");
  const [who, setWho] = useState<PersonaId>("practice-manager");
  const [due, setDue] = useState(() => new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Ask for information</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">About: {label}</p>
        <div className="space-y-3">
          <div><Label className="mb-1 block text-xs">Question</Label><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Confirm Integration Management headcount for Malaysia" /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1 block text-xs">Assign to</Label>
              <Select value={who} onValueChange={(v) => setWho(v as PersonaId)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DEMO_PERSONAS.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} · {p.role}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label className="mb-1 block text-xs">Due</Label><Input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
          </div>
          <Button disabled={!q.trim() || !due} onClick={() => { askForInfo(objKey, label, q.trim(), who, due); setQ(""); onOpenChange(false); toast.success("Question assigned"); }}>Assign question</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

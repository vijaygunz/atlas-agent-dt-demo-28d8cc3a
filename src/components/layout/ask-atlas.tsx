import { useEffect, useState } from "react";
import { MessageSquare, Send, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Msg = { id: number; side: "you" | "atlas"; text: string };

const CANNED = [
  "Utilisation is 73.3% across the 13-week window — about 2pp below the 75% target, with the dip concentrated in Manager grade in weeks 3 to 5.",
  "There are 15 practitioners with more than five unallocated days in the next three weeks. The Bench page has a proposal for each of them.",
  "Six approvals are waiting on you. Two are allocation confirmations that also need the Client Partner.",
  "Projected margin on the Bank A programme sits above the Client Partner floor, but the over-servicing step in the margin bridge is the biggest drag.",
  "I can only answer from the seeded demo data in this prototype — nothing here is live client information.",
];

const SUGGESTIONS = [
  "How is utilisation tracking?",
  "Who is on the bench?",
  "What needs my approval?",
];

export function AskAtlas() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 0,
      side: "atlas",
      text: "Hello — I'm Atlas. Ask me about utilisation, the bench, approvals or engagement economics.",
    },
  ]);

  useEffect(() => {
    const openAtlas = () => setOpen(true);
    window.addEventListener("atlas:open", openAtlas);
    return () => window.removeEventListener("atlas:open", openAtlas);
  }, []);

  function send(text: string) {
    const value = text.trim();
    if (!value) return;
    setMessages((prev) => [
      ...prev,
      { id: prev.length, side: "you", text: value },
      { id: prev.length + 1, side: "atlas", text: CANNED[prev.length % CANNED.length]! },
    ]);
    setDraft("");
  }

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 h-12 gap-2 rounded-full px-5 shadow-lg print:hidden"
      >
        <Sparkles className="size-4" />
        Ask Atlas
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b border-border">
            <SheetTitle className="flex items-center gap-2">
              <MessageSquare className="size-4 text-primary" />
              Ask Atlas
            </SheetTitle>
            <SheetDescription>Demo assistant — canned answers from the seeded data.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                  m.side === "you"
                    ? "ml-auto bg-primary text-primary-foreground"
                    : "bg-secondary text-foreground",
                )}
              >
                {m.text}
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-border p-4">
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <Button key={s} variant="outline" size="sm" className="font-normal" onClick={() => send(s)}>
                  {s}
                </Button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send(draft);
              }}
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about capacity, bench, margin…"
              />
              <Button type="submit" size="icon" aria-label="Send">
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

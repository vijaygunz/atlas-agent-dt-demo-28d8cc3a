import { useEffect, useState } from "react";
import { MessageSquare, Send, Sparkles } from "lucide-react";

import { askAtlas, ASK_FALLBACK } from "@/data/ask-atlas";
import { useSession } from "@/data/session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Msg = { id: number; side: "you" | "atlas"; text: string };

const SUGGESTIONS_BY_PERSONA: Record<string, string[]> = {
  "practice-manager": ["Who on bench has GenAI experience?", "What's our biggest shortfall?", "What needs my approval?"],
  "project-manager": ["Is my engagement fully staffed?", "How is my margin tracking?", "What needs my approval?"],
  "regional-managing-partner": ["Which country is furthest below target?", "Where is the biggest demand gap?", "What leadership decisions are open?"],
  "resource-manager": ["Who in my book rolls off soon?", "Which open roles start next?", "Who is on the bench?"],
  practitioner: ["How am I tracking against my KPI?", "Which open roles fit me?", "When am I next free?"],
};

export function AskAtlas() {
  const persona = useSession();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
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

  async function send(text: string) {
    const value = text.trim();
    if (!value || thinking) return;
    setMessages((prev) => [...prev, { id: prev.length, side: "you", text: value }]);
    setDraft("");
    setThinking(true);
    let answer = ASK_FALLBACK;
    try {
      answer = (await askAtlas(value, persona?.id ?? "practice-manager")).text;
    } catch {
      /* the fallback line already covers this */
    }
    setThinking(false);
    setMessages((prev) => [...prev, { id: prev.length, side: "atlas", text: answer }]);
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
            <SheetDescription>
              Demo assistant — answers from the data on your pages. It can't take actions.
            </SheetDescription>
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
            {thinking ? (
              <div className="max-w-[85%] rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
                Atlas is thinking…
              </div>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-border p-4">
            <div className="flex flex-wrap gap-2">
              {(SUGGESTIONS_BY_PERSONA[persona?.id ?? ""] ?? SUGGESTIONS_BY_PERSONA["practice-manager"]!).map((s) => (
                <Button
                  key={s}
                  variant="outline"
                  size="sm"
                  className="font-normal"
                  disabled={thinking}
                  onClick={() => void send(s)}
                >
                  {s}
                </Button>
              ))}
            </div>
            <form
              className="flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about capacity, bench, margin…"
              />
              <Button type="submit" size="icon" aria-label="Send" disabled={thinking}>
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

import { createServerFn } from "@tanstack/react-start";
import { aiLanguageInstructions } from './ai-language';

/**
 * Ask Atlas — grounded question answering.
 *
 * The browser builds a compact, aggregate-only context object and sends it
 * with the question. The model may only answer from that context; every
 * number in the answer was computed in deterministic TypeScript first.
 */
export const askAtlasAI = createServerFn({ method: "POST" })
  .inputValidator(
    (input: { question: string; persona: string; context: Record<string, unknown>; language?: string }) => input,
  )
  .handler(async ({ data }): Promise<string> => {
    const { callResponses } = await import("./ai-gateway.server");
    return callResponses({
      instructions: [
        `You are Atlas, the resourcing assistant inside a professional-services scheduling portal. You are answering ${data.persona}.`,
        "Answer only from the data context supplied with the question. Never invent, estimate or extrapolate a number that is not in the context.",
        "If the answer is not in the context, say so plainly in one sentence and name the page that would have it (Capacity, Bench, Demand vs Supply, Approvals, Reports, Engagement economics, or the regional dashboard).",
        "Keep answers short — two or three sentences at most — factual, no bullet lists, no headings, no markdown.",
        aiLanguageInstructions(data.language),
        "When the context contains authoritativeAnswer, translate that answer faithfully without adding or removing facts. Preserve its numbers, names and skill tags exactly.",
        "Where a figure comes from a named part of the context, add a short parenthetical source, for example '(from Capacity, 13-week window)' or '(from Demand vs Supply by skill set)'.",
        "You answer questions only. Never say or imply that you have approved, endorsed, held, released or changed anything; if asked to act, say the person needs to do it on the relevant page.",
        "Never pair a person's name with pay, compensation band or notice period — that detail is not in your context and must not be guessed.",
      ].join(" "),
      input: JSON.stringify({ question: data.question, dataContext: data.context }),
    });
  });

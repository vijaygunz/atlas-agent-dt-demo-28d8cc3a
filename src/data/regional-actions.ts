import { approvals, auditEvents, crossBorderSecondments, practitioners } from "./seed";
import { persistUpdate } from "./remote/sync";
import type { SecondmentStatus } from "./types";

export function decideSecondment(
  id: string,
  decision: Extract<SecondmentStatus, "approved" | "rejected">,
  rationale: string,
  decidedBy = "Kim Lao (Regional Managing Partner)",
) {
  const secondment = crossBorderSecondments.find((item) => item.id === id);
  if (!secondment || secondment.status !== "proposed") return false;
  const practitioner = practitioners.find((person) => person.id === secondment.practitionerId);
  const now = new Date().toISOString();

  secondment.status = decision;
  persistUpdate(crossBorderSecondments, secondment);
  approvals.push({
    id: `apr-mobility-${id}-${Date.now()}`,
    type: "Allocation",
    subject: `${practitioner?.name ?? secondment.practitionerId}: ${secondment.fromCountry} → ${secondment.toCountry}`,
    proposedBy: "Mobility Agent",
    rationale: `Cross-border deployment from ${secondment.fromCountry} to ${secondment.toCountry}, weeks ${secondment.startWeek + 1}-${secondment.endWeek + 1}.`,
    status: decision,
    decisionRationale: rationale,
    decidedBy,
    createdAt: now,
    decidedAt: now,
  });
  auditEvents.push({
    id: `aud-mobility-${id}-${Date.now()}`,
    timestamp: now,
    agent: "Mobility Agent",
    action: `${decision === "approved" ? "Approved" : "Rejected"} cross-border secondment ${id}`,
    dataAccessed: [`practitioner:${secondment.practitionerId}`, `secondment:${id}`],
    outcome: `${decision === "approved" ? "Approved" : "Rejected"} by ${decidedBy} — “${rationale}”`,
    humanOverride: decision === "rejected",
  });
  return true;
}
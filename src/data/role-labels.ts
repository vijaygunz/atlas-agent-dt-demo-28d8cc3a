export function displayPersonaLabel(role: string): string {
  if (role === "Practice Manager") return "Offering Lead";
  if (role === "Project Manager") return "Engagement Partner";
  return role;
}

export function displayApprovalRole(role: string): string {
  if (role === "Practice Manager") return "Offering Lead";
  if (role === "Engagement Partner" || role === "Partner") return "Client Partner";
  return role;
}

export function displayInboxType(type: string): string {
  return type === "Partner-level assignment" ? "Client Partner-level assignment" : type;
}
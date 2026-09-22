export function displayPersonaLabel(role: string): string {
  return role
    .replaceAll("Practice Manager", "Offering Lead")
    .replaceAll("Project Manager", "Engagement Partner");
}

export function displayApprovalRole(role: string): string {
  if (role === "Practice Manager") return "Offering Lead";
  if (role === "Engagement Partner" || role === "Partner") return "Client Partner";
  return role;
}

export function displayInboxType(type: string): string {
  return type === "Partner-level assignment" ? "Client Partner-level assignment" : type;
}
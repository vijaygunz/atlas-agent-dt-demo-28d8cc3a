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

/** Maps stored audit/status wording to the current user-facing booking terminology. */
export function displayBookingLabel(value: string): string {
  return value
    .replaceAll("Soft-held", "Soft-booked")
    .replaceAll("soft-held", "soft-booked")
    .replaceAll("Soft-holds", "Soft-bookings")
    .replaceAll("soft-holds", "soft-bookings")
    .replaceAll("Soft-hold", "Soft-booked")
    .replaceAll("soft-hold", "soft-booked")
    .replaceAll("Soft hold", "Soft booking")
    .replaceAll("soft hold", "soft booking");
}
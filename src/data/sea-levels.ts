/** SEA supported levels; unknown upload values are rejected, never promoted. */
export const SEA_LEVELS = ['Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Director'] as const;
export function seaLevel(value: string): string {
  return value.trim();
}
export function seaLevelText(value: string): string {
  return value;
}
export function seaLevelOrder(a: string, b: string): number {
  return SEA_LEVELS.findIndex(level => level === seaLevel(a)) - SEA_LEVELS.findIndex(level => level === seaLevel(b));
}
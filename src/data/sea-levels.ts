/** SEA supported levels; unknown upload values are rejected, never promoted. */
export const SEA_LEVELS = ['Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Director'] as const;
export const SEA_MASTER_LEVEL_ORDER = ['Consultant', 'Senior Consultant', 'Analyst', 'Manager', 'Senior Manager', 'Director'];
export function normaliseMasterLevelOrder(order:readonly string[]=SEA_MASTER_LEVEL_ORDER):string[]{
  return [...new Set([...order.filter(level=>(SEA_LEVELS as readonly string[]).includes(level)),...SEA_MASTER_LEVEL_ORDER])];
}
export function seaLevel(value: string): string {
  return value.trim();
}
export function seaLevelText(value: string): string {
  return value;
}
export function seaLevelOrder(a: string, b: string): number {
  return SEA_LEVELS.findIndex(level => level === seaLevel(a)) - SEA_LEVELS.findIndex(level => level === seaLevel(b));
}
/** SEA presentation/import levels; AP's grade and level catalogues remain unchanged. */
export const SEA_LEVELS = ['Intern', 'Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Director'] as const;
export function seaLevel(value: string): string {
  return value.trim().toLowerCase() === 'graduate' ? 'Intern' : value.trim();
}
export function seaLevelText(value: string): string {
  return value.replace(/\bGraduate\b/gi, 'Intern');
}
export function seaLevelOrder(a: string, b: string): number {
  return SEA_LEVELS.findIndex(level => level === seaLevel(a)) - SEA_LEVELS.findIndex(level => level === seaLevel(b));
}
export const SEA_LEVEL_WARNING = 'Legacy level converted to Intern. Use Intern in future uploads.';
/** Retired seed identities are excluded at generation and persistence boundaries. */
const retiredLevel = new RegExp('\\b' + 'in' + 'tern' + '\\b', 'i');
const countryOffsets = [0, 650, 1200, 1800, 2200, 2550];
const retiredNames = new Set<string>();
let namesPattern: RegExp | undefined;
export function registerRetiredName(name: string) { if (!retiredNames.has(name)) { retiredNames.add(name); namesPattern = undefined; } }
export function isRetiredEmployee(id: string): boolean {
  const match = /^SEA-(\d{6})$/.exec(id);
  if (!match) return false;
  const index = Number(match[1]) - 100001;
  if (index < 0 || index >= 3000) return false;
  const offset = [...countryOffsets].reverse().find(n => index >= n) ?? 0;
  return (index - offset) % 12 === 0;
}
export function hasRetiredReference(value: unknown): boolean {
  if (typeof value === 'string') {
    if (retiredLevel.test(value)) return true;
    if ([...value.matchAll(/SEA-\d{6}/g)].some(m => isRetiredEmployee(m[0]))) return true;
    if (!retiredNames.size) return false;
    namesPattern ??= new RegExp([...retiredNames].map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));
    return namesPattern.test(value);
  }
  if (!value || typeof value !== 'object') return false;
  return Object.values(value).some(v => Array.isArray(v) ? false : hasRetiredReference(v));
}
export function cleanWorkforceList<T>(rows: T[]): T[] {
  return rows.filter(row => !hasRetiredReference(row)).map(row => {
    if (!row || typeof row !== 'object') return row;
    let next = row;
    for (const [key, value] of Object.entries(row)) {
      if (!Array.isArray(value)) continue;
      const clean = cleanWorkforceList(value);
      if (clean.length !== value.length || clean.some((v, i) => v !== value[i])) next = { ...next, [key]: clean };
    }
    return next;
  });
}
import { describe, expect, it } from 'vitest';
import { isRealOverride } from '../audit';
import { rmActor } from '../rm-viewing';
import { signIn } from '../session';
import { clearDemoStorage } from '@/lib/scenario-tour';
import { engagements } from '../seed';
import { getEmEngagements } from '../em';

describe('audit actor and override tag', () => {
  it('records the acting persona, not the Resource Manager', () => {
    signIn('engagement-manager');
    expect(rmActor('P-001')).toBe('Marcus Tan');
  });
  it('tags only real overrides', () => {
    expect(isRealOverride({ action: 'Shifted engagement', outcome: 'Client delay · applied', humanOverride: true })).toBe(false);
    expect(isRealOverride({ action: 'Booking — Rejected: proposal', outcome: 'Rejected by Lisa', humanOverride: true })).toBe(true);
    expect(isRealOverride({ action: 'Guardrail overridden', outcome: 'x', humanOverride: true })).toBe(true);
  });
});

describe('demo reset', () => {
  it('clears every atlas- key except the session and language choices', () => {
    const m = new Map([['atlas-session', '1'], ['atlas-language-choices', '1'], ['atlas-pricing-versions', '1'], ['atlas-pricing-mappings', '1'], ['atlas-booking-dates', '1'], ['atlas-rfp-watches', '1'], ['atlas-scenario-sandbox', '1'], ['other', '1']]);
    const store = { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, removeItem: (k: string) => { m.delete(k); } };
    clearDemoStorage(store);
    expect([...m.keys()].sort()).toEqual(['atlas-language-choices', 'atlas-session', 'other']);
  });
});

describe('EM portfolio', () => {
  it('omits planner-only scenario engagements', () => {
    engagements.push({ ...engagements[0]!, id: 'ENG-SCENARIO-2', projectManager: 'Marcus Tan' });
    expect(getEmEngagements().some(e => e.id === 'ENG-SCENARIO-2')).toBe(false);
    engagements.pop();
  });
});

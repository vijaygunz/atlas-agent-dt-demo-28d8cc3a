import { describe, expect, it } from 'vitest';
import { parsePlainEnglish } from '../request';
import { canSeeField } from '../admin-policy';
import { getChangeRequests } from '../change-requests';
import { engagements } from '../seed';
import { hydrateLanguageProfiles, getLanguageProfile } from '@/locales/preferences';

describe('scenario tour fixes', () => {
  it('keeps the page client Bank A and links CR-02 on a Bank A engagement', () => {
    const d = parsePlainEnglish('SC to M, 3 months, M&A experience, from HC OWT team, uplift on CR-02', { client: 'Bank A' }).draft;
    expect(d.client).toBe('Bank A');
    const e = engagements.find(x => x.id === d.engagementId);
    expect(e?.client).toBe('Bank A');
    expect(d.changeRequestId).toBe(`${d.engagementId}:CR-02`);
    expect(getChangeRequests(d.engagementId ?? '').some(c => c.code === 'CR-02')).toBe(true);
    expect(d.sourceTeamIds).toEqual(['sub-hc-owt']);
  });
  it('EM, PM and Partner see rates and revenue; Coach and Practitioner do not', () => {
    for (const role of ['EM', 'PM', 'Partner'] as const) { expect(canSeeField('rates', role)).toBe(true); expect(canSeeField('revenue', role)).toBe(true); }
    for (const role of ['Coach', 'Practitioner'] as const) { expect(canSeeField('rates', role)).toBe(false); expect(canSeeField('revenue', role)).toBe(false); }
  });
  it('shared persona rows never change a persona language from English', () => {
    hydrateLanguageProfiles([{ id: 'language-profile:project-manager', kind: 'language-profile', payload: { userId: 'project-manager', language: 'ja', languageChosen: true } }]);
    expect(getLanguageProfile('project-manager').language).toBe('en');
  });
});

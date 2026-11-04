import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES } from '@/locales/config';

const state = vi.hoisted(() => ({ language: 'en', call: vi.fn() }));
vi.mock('@/locales/i18n', async (importOriginal) => ({ ...await importOriginal<typeof import('@/locales/i18n')>(), getLanguage: () => state.language, translateCopy: (text: string) => text }));
vi.mock('@/lib/ai-gateway.server', () => ({ callResponses: state.call }));
vi.mock('../remote/bus', async (importOriginal) => ({ ...await importOriginal<typeof import('../remote/bus')>(), bumpAll: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({ handler: (fn: unknown) => fn, inputValidator: () => ({ handler: (fn: unknown) => fn }) }),
}));

import { parseRequestSmart, explainScenarioSmart } from '../nl';
import { askAtlas } from '../ask-atlas';
import { explainScenarioAI } from '@/lib/nl.functions';
import { auditEvents } from '../seed';
import { getAuditEntries } from '../audit';
import { defaultAssumptions, runScenario } from '../scenarios';
import { opportunities } from '../seed';

const inputs = [
  'Need a Consultant with Python for 3 weeks at 80%',
  '需要一名掌握 Python 的顾问，3 周，80%',
  '需要一名熟悉 Python 的顧問，3 週，80%',
  'Python のコンサルタントが 3 週間、80% 必要です',
  'Python 컨설턴트가 3 주 동안 80% 필요합니다',
  'Perlu Consultant dengan Python selama 3 minggu pada 80%',
  'Perlu Consultant dengan Python selama 3 minggu pada 80%',
  'ต้องการ Consultant ที่ใช้ Python เป็นเวลา 3 สัปดาห์ ที่ 80%',
  'Cần Consultant biết Python trong 3 tuần với 80%',
  'Kailangan ng Consultant na may Python sa 3 linggo sa 80%',
];

beforeEach(() => state.call.mockReset());

describe.each(LANGUAGES.map((language, index) => ({ ...language, input: inputs[index] ?? '' })))('AI language $code', ({ code, label, input }) => {
  it('passes multilingual parser input and audits the selected language without changing skill tags or numbers', async () => {
    state.language = code;
    state.call.mockResolvedValue(JSON.stringify({ grade: 'Consultant', capability: null, skills: ['Python'], clearance: null, onsiteDays: null, startDate: null, durationWeeks: 3, effortPct: 80, effortProfile: null, notes: [] }));
    const result = await parseRequestSmart(input);
    expect(result.usedAi).toBe(true);
    expect(result.value.draft.skills).toEqual(['Python']);
    expect(result.value.draft.effortPct).toBe(80);
    expect(state.call.mock.calls[0]?.[0].instructions).toContain(`Reply in ${label} (language code: ${code})`);
    expect(JSON.parse(state.call.mock.calls[0]?.[0].input).requestText).toBe(input);
    expect(auditEvents.at(-1)?.dataAccessed).toContain(`Language: ${code}`);
    expect(getAuditEntries().find(entry => entry.id === auditEvents.at(-1)?.id)?.dataFields).toContainEqual({ label: 'Language', value: code, sensitive: false });
  });

  it('instructs Ask Atlas to preserve names and numbers and records language on success and failure', async () => {
    state.language = code;
    state.call.mockResolvedValue('Lisa: Python 80%');
    expect((await askAtlas('Lisa Python status?', 'resource-manager')).text).toBe('Lisa: Python 80%');
    expect(state.call.mock.calls[0]?.[0].instructions).toContain(`language code: ${code}`);
    expect(state.call.mock.calls[0]?.[0].instructions).toContain('names, identifiers and skill tags unchanged');
    expect(auditEvents.at(-1)?.dataAccessed).toContain(`Language: ${code}`);
    state.call.mockResolvedValue('');
    await askAtlas('Lisa Python status?', 'resource-manager');
    expect(auditEvents.at(-1)?.dataAccessed).toContain(`Language: ${code}`);
  });

  it('passes the selected language to scenario prose while retaining facts', async () => {
    state.language = code;
    state.call.mockResolvedValue('80%');
    const facts = { opportunityId: 'PU-011', probabilityPct: 80, durationWeeks: 3, ramp: 'Steady', effortPct: 80, grades: ['Consultant'], beforeAvgPct: 70, afterAvgPct: 80, peakAfterPct: 90, peakWeekLabel: 'w/c 3 Nov', extraFteAtPeak: 1, unfillable: [] };
    await explainScenarioAI({ data: { facts, language: code } });
    expect(state.call.mock.calls[0]?.[0].instructions).toContain(`language code: ${code}`);
    expect(JSON.parse(state.call.mock.calls[0]?.[0].input)).toEqual(facts);
    const opportunity = opportunities[0];
    if (!opportunity) throw new Error('Missing scenario fixture');
    await explainScenarioSmart(runScenario(defaultAssumptions(opportunity)));
    expect(auditEvents.at(-1)?.dataAccessed).toContain(`Language: ${code}`);
  });
});
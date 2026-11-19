import { expect, it } from 'vitest';
import { createChatSession, logSeaSessionCleared } from '../sea-chat-session';
import { auditEvents } from '../seed';

it('restores conversation and pill inputs before five seconds, once only', () => {
  const session = createChatSession<{messages:string[];query:string;brief:string|null}>();
  const snapshot = {messages:['person','alerts','project'],query:'SEA-100003',brief:'Leadership brief'};
  session.clear(snapshot, 1000);
  expect(session.undo(5999)).toEqual(snapshot);
  expect(session.undo(5999)).toBeNull();
});
it('undo expires at exactly five seconds', () => {
  const session = createChatSession<string[]>();
  session.clear(['old conversation'], 1000);
  expect(session.undo(6000)).toBeNull();
});
it('clearing invalidates delayed answers, including after undo', () => {
  const session = createChatSession<string[]>(), pending = session.token();
  session.clear(['old'], 1000);
  expect(session.isCurrent(pending)).toBe(false);
  const cleared = session.token();
  session.undo(1001);
  expect(session.isCurrent(pending)).toBe(false);
  expect(session.isCurrent(cleared)).toBe(false);
});
it('each clear logs the exact action without conversation content', () => {
  const before = auditEvents.length;
  logSeaSessionCleared(); logSeaSessionCleared();
  const entries = auditEvents.slice(before);
  expect(entries).toHaveLength(2);
  for (const entry of entries) {
    expect(entry.action).toBe('Ask Atlas session cleared');
    expect(entry.dataAccessed).toEqual([]);
    expect(entry.outcome).toBe('New SEA Ask Atlas session started');
  }
});
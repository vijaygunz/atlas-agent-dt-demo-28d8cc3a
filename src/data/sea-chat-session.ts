import { auditEvents } from './seed';
import { getPersona } from './session';

export const CHAT_UNDO_MS = 5000;
/** A session generation prevents pending replies from reappearing after a clear or undo. */
export function createChatSession<T>() {
  let generation = 0;
  let previous: { value: T; expires: number } | null = null;
  return {
    token: () => generation,
    isCurrent: (token: number) => token === generation,
    clear(value: T, now = Date.now()) {
      generation += 1;
      previous = { value, expires: now + CHAT_UNDO_MS };
    },
    undo(now = Date.now()): T | null {
      if (!previous || now >= previous.expires) { previous = null; return null; }
      const value = previous.value;
      previous = null;
      generation += 1;
      return value;
    },
    expire() { previous = null; },
  };
}
export function logSeaSessionCleared() {
  auditEvents.push({
    id: crypto.randomUUID(), timestamp: new Date().toISOString(),
    agent: getPersona()?.name ?? 'SEA Scheduler', action: 'Ask Atlas session cleared',
    dataAccessed: [], outcome: 'New SEA Ask Atlas session started', humanOverride: false,
  });
}
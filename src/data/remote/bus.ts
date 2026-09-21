/**
 * A tiny fan-out bus so remote changes (hydration, realtime) can nudge every
 * in-memory store's version counter without those stores importing each other.
 */
const emitters = new Set<() => void>();

export function registerEmitter(emit: () => void): void {
  emitters.add(emit);
}

export function bumpAll(): void {
  emitters.forEach((emit) => emit());
}

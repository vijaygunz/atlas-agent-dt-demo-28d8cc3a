/** Tiny browser-storage list store with a React version hook, shared by demo workflows. */
import { useSyncExternalStore } from "react";
import { cleanWorkforceList } from './workforce-retirement';

export function createLocalList<T>(key: string) {
  let items: T[] = [];
  let loaded = false;
  let version = 0;
  const listeners = new Set<() => void>();

  function load() {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      items = JSON.parse(window.localStorage.getItem(key) ?? "[]") as T[];
      const clean = cleanWorkforceList(items);
      if (JSON.stringify(clean) !== JSON.stringify(items)) window.localStorage.setItem(key, JSON.stringify(clean));
      items = clean;
    } catch {
      items = [];
    }
  }
  function subscribe(cb: () => void) {
    load();
    listeners.add(cb);
    return () => listeners.delete(cb);
  }
  return {
    all(): T[] {
      load();
      return items;
    },
    set(next: T[]) {
      load();
      items = cleanWorkforceList(next);
      version += 1;
      if (typeof window !== "undefined") window.localStorage.setItem(key, JSON.stringify(items));
      listeners.forEach((l) => l());
    },
    useVersion(): number {
      return useSyncExternalStore(subscribe, () => version, () => 0);
    },
  };
}

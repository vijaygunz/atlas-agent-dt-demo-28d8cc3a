/** Browser-only sandbox flag. Guided scenarios never write to shared hosted data. */
export const SCENARIO_MODE_KEY = 'atlas-scenario-sandbox';
export function isScenarioSandbox() {
  return typeof window !== 'undefined' && window.localStorage.getItem(SCENARIO_MODE_KEY) === '1';
}
import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";

/**
 * Presenter-driven demo tour.
 *
 * The tour only navigates between routes and spotlights elements — it never
 * clicks an action button, submits a form or mutates any data. The presenter
 * performs the real actions themselves while the caption supplies the
 * talking point.
 */

export type TourStep = {
  /** Route the step lives on. Omitted = stay on whatever page we are on. */
  route?: string;
  selector: string;
  title: string;
  caption: string;
};

export const TOUR_STEPS: TourStep[] = [
  {
    route: "/",
    selector: '[data-tour="persona-cards"]',
    title: "Three points of view",
    caption:
      "Choose a fictional Offering Lead, Engagement Partner, or Regional Managing Partner — the third view is built for a regional executive.",
  },
  {
    route: "/dashboard",
    selector: '[data-tour="hero-headline"]',
    title: "What needs attention",
    caption:
      "Atlas surfaces what needs attention as soon as you log in, not a static KPI wall.",
  },
  {
    route: "/dashboard",
    selector: '[data-tour="hero-metric"]',
    title: "Live numbers",
    caption: "Every number here is live from the underlying data, not a mockup value.",
  },
  {
    route: "/capacity",
    selector: '[data-tour="capacity-chart"]',
    title: "Capacity risk, early",
    caption:
      "Atlas proactively flags capacity risk 6+ weeks out — here, Manager-grade utilisation dips below target in weeks 3 to 5.",
  },
  {
    route: "/demand",
    selector: '[data-tour="demand-project-top-row"]',
    title: "Biggest shortage first",
    caption:
      "Project demand and staffed supply are compared directly, with the largest staffing gap shown first.",
  },
  {
    route: "/bench",
    selector: '[data-tour="bench-endorse"]',
    title: "Agents propose, people decide",
    caption:
      "Bench proposals are one-click to endorse, and reversible for 24 hours — agents propose, a human approves.",
  },
  {
    route: "/bench",
    selector: '[data-tour="bench-reasoning"]',
    title: "Reasoning, not a black box",
    caption:
      "Every recommendation can show its own reasoning, step by step — not a black-box score.",
  },
  {
    selector: '[data-tour="persona-switcher"]',
    title: "The other side",
    caption:
      "Now switching to the Engagement Partner view, to see the other side of the same negotiation.",
  },
  {
    route: "/request",
    selector: '[data-tour="plain-english-tab"]',
    title: "Just say what you need",
    caption: "An Engagement Partner can just describe what they need in plain English.",
  },
  {
    route: "/shortlists",
    selector: '[data-tour="shortlist-confirm"]',
    title: "Explained, and guarded",
    caption:
      "Every recommendation is explained, never a black-box score — and confirming an allocation is blocked automatically if it would breach independence or margin guardrails.",
  },
  {
    route: "/holds",
    selector: '[data-tour="guardrail-block"]',
    title: "Guardrails stop unsafe allocations",
    caption:
      "Atlas blocks confirmation when an allocation fails independence, margin, or a client constraint — it never overrides the rule itself.",
  },
  {
    route: "/holds",
    selector: '[data-tour="guardrail-reasoning"]',
    title: "See the failed check",
    caption:
      "The same applies when something's blocked — you can see exactly which check failed.",
  },
  {
    selector: '[data-tour="persona-switcher"]',
    title: "The regional view",
    caption:
      "Now switch to Kim Lao — a very different kind of dashboard, built for an executive, not an operator.",
  },
  {
    route: "/dashboard",
    selector: '[data-tour="regional-country-comparison"]',
    title: "Country comparison",
    caption: "Every country compared at a glance, worst first.",
  },
  {
    route: "/dashboard",
    selector: '[data-tour="regional-demand-supply"]',
    title: "Regional gap analysis",
    caption: "The same gap analysis, now at a regional level.",
  },
  {
    route: "/dashboard",
    selector: '[data-tour="leadership-decisions"]',
    title: "Leadership decisions only",
    caption:
      "Only genuine executive-level items ever reach him — routine approvals stay with the Offering Lead and Engagement Partner.",
  },
  {
    route: "/reports",
    selector: '[data-tour="success-metrics"]',
    title: "Tracking the pilot",
    caption: "This is how the pilot's targets are tracked against the plan.",
  },
];

function waitForElement(selector: string, timeout = 1500): Promise<Element | null> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const el = document.querySelector(selector);
      if (el) return resolve(el);
      if (Date.now() - started > timeout) return resolve(null);
      window.setTimeout(tick, 100);
    };
    tick();
  });
}

let active: Driver | null = null;

export function isTourActive() {
  return Boolean(active?.isActive());
}

export function endDemoTour() {
  active?.destroy();
  active = null;
}

type NavigateFn = (opts: { to: string }) => unknown;

export function startDemoTour(navigate: NavigateFn) {
  // Always start from a clean slate so the tour is re-runnable without a reload.
  endDemoTour();

  // Steps are built once. driver.js falls back to a centred popover when the
  // selector is not on the page (e.g. the shortlist has no request yet), so we
  // never need to rebuild the list mid-tour — doing so resets its internal
  // state and leaves stray overlays behind.
  const steps: DriveStep[] = TOUR_STEPS.map((s) => ({
    element: s.selector,
    popover: { title: s.title, description: s.caption },
  }));

  const instance = driver({
    steps,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "End tour",
    allowClose: true,
    overlayClickBehavior: "close",
    smoothScroll: true,
    stagePadding: 8,
    stageRadius: 10,
    popoverClass: "atlas-tour",
    onNextClick: () => void goToStep((instance.getActiveIndex() ?? 0) + 1),
    onPrevClick: () => void goToStep((instance.getActiveIndex() ?? 0) - 1),
    onDoneClick: () => endDemoTour(),
    onCloseClick: () => endDemoTour(),
    onPopoverRender: (popover) => {
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "atlas-tour-skip";
      skip.textContent = "Skip tour";
      skip.addEventListener("click", () => endDemoTour());
      popover.footer.insertBefore(skip, popover.footer.firstChild);
    },
    onDestroyed: () => {
      active = null;
    },
  });

  active = instance;

  async function goToStep(index: number) {
    const step = TOUR_STEPS[index];
    if (!step) {
      endDemoTour();
      return;
    }
    if (step.route && window.location.pathname !== step.route) {
      await navigate({ to: step.route });
      await waitForElement(step.selector);
      // Let the page settle (charts, reveal animations) before positioning.
      await new Promise((r) => window.setTimeout(r, 250));
    }
    if (!active) return;
    instance.moveTo(index);
  }

  // The first step lives on the login screen; we never navigate there
  // ourselves (that would sign the presenter out mid-demo) — if we are not on
  // it, the caption simply shows centred.
  instance.drive(0);
}

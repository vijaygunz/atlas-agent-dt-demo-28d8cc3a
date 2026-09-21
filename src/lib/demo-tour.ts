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
    title: "Two points of view",
    caption:
      "This is a fictional Practice Manager and Project Manager, so you can see both sides of how Atlas works.",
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
    route: "/bench",
    selector: '[data-tour="bench-endorse"]',
    title: "Agents propose, people decide",
    caption:
      "Bench proposals are one-click to endorse, and reversible for 24 hours — agents propose, a human approves.",
  },
  {
    selector: '[data-tour="persona-switcher"]',
    title: "The other side",
    caption:
      "Now switching to the Project Manager view, to see the other side of the same negotiation.",
  },
  {
    route: "/request",
    selector: '[data-tour="plain-english-tab"]',
    title: "Just say what you need",
    caption: "A Project Manager can just describe what they need in plain English.",
  },
  {
    route: "/shortlists",
    selector: '[data-tour="shortlist-confirm"]',
    title: "Explained, and guarded",
    caption:
      "Every recommendation is explained, never a black-box score — and confirming an allocation is blocked automatically if it would breach independence or margin guardrails.",
  },
  {
    route: "/reports",
    selector: '[data-tour="success-metrics"]',
    title: "Tracking the pilot",
    caption: "This is how the pilot's targets are tracked against the plan.",
  },
];

function waitForElement(selector: string, timeout = 4000): Promise<Element | null> {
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

  const buildSteps = (): DriveStep[] =>
    TOUR_STEPS.map((s) => {
      const popover = { title: s.title, description: s.caption };
      // Fall back to a centred popover if the element is not on screen
      // (e.g. the shortlist has no request yet) rather than breaking the tour.
      return document.querySelector(s.selector)
        ? { element: s.selector, popover }
        : { popover };
    });

  const instance = driver({
    steps: buildSteps(),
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
    instance.setSteps(buildSteps());
    instance.moveTo(index);
  }

  void (async () => {
    const first = TOUR_STEPS[0]!;
    // Only jump to the login screen if the presenter is already there —
    // never sign anyone out mid-demo.
    if (document.querySelector(first.selector)) {
      instance.setSteps(buildSteps());
      instance.drive(0);
    } else {
      instance.setSteps(buildSteps());
      instance.drive(0);
    }
  })();
}

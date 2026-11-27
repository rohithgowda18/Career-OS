import { flushSync } from "react-dom";

/**
 * Wraps a UI navigation or view state update in the native View Transitions API
 * when supported by the browser and when reduced motion is not requested.
 */
export function navigateWithTransition(updateCallback: () => void): void {
  if (typeof document === "undefined") {
    updateCallback();
    return;
  }

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (!doc.startViewTransition || prefersReducedMotion) {
    updateCallback();
    return;
  }

  doc.startViewTransition(() => {
    flushSync(() => {
      updateCallback();
    });
  });
}

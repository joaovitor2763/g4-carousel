import { flushSync } from "react-dom";

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function withTransition(change: () => void) {
  if (!document.startViewTransition || reducedMotion()) return change();
  document.startViewTransition(() => flushSync(change));
}

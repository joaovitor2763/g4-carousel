import { useSyncExternalStore } from "react";
import { withTransition } from "./transitions";

const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};

const before = new Set<(href: string) => Promise<void> | void>();

export function beforeNavigate(prepare: (href: string) => Promise<void> | void) {
  before.add(prepare);
  return () => void before.delete(prepare);
}

export async function navigate(href: string) {
  await Promise.all([...before].map((prepare) => Promise.race([prepare(href), new Promise((done) => setTimeout(done, 400))])));
  withTransition(() => {
    window.history.pushState(null, "", href);
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.scrollTo({ top: 0 });
  });
}

export function usePathname() {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function setupLinks() {
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element | null)?.closest?.("a");
    const href = link?.getAttribute("href");
    if (!link || !href || link.target === "_blank" || link.hasAttribute("download") || !href.startsWith("/") || href.startsWith("/api/")) return;
    event.preventDefault();
    void navigate(href);
  });
}

import { forwardRef, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { setLinkComponent } from "@g4ai/ds";

const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  return () => window.removeEventListener("popstate", cb);
};

export function navigate(href: string) {
  window.history.pushState(null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function usePathname() {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

const Link = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>(function Link({ href, onClick, children, ...props }, ref) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || props.target === "_blank" || /^[a-z]+:/i.test(href) || href.startsWith("/api/")) return;
    e.preventDefault();
    navigate(href);
  };
  return (
    <a ref={ref} href={href} onClick={go} {...props}>
      {children}
    </a>
  );
});

export function setupLinks() {
  setLinkComponent(Link);
}

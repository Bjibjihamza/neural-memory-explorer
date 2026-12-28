import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";

const CHANGED = "explorer:address";
const explorerView = { search: "" }; // choices of the reader in the Explorer, kept while other pages are open

const subscribe = (listen: () => void) => {
  window.addEventListener("popstate", listen);
  window.addEventListener(CHANGED, listen);
  return () => {
    window.removeEventListener("popstate", listen);
    window.removeEventListener(CHANGED, listen);
  };
};
export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

export function goTo(address: string) {
  if (window.location.pathname === "/") explorerView.search = window.location.search;
  window.history.pushState(null, "", address === "/" ? `/${explorerView.search}` : address);
  window.dispatchEvent(new Event(CHANGED));
  const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
  if (!target) window.scrollTo(0, 0);
}

/** Link inside the application. A click with a modifier key keeps its normal effect (new tab). */
export function Link({ to, children, ...rest }: { to: string; children: ReactNode; className?: string; title?: string; "aria-current"?: "page" }) {
  const onClick = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    goTo(to);
  };
  return <a href={to} onClick={onClick} {...rest}>{children}</a>;
}

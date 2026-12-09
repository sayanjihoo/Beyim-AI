// Installing the app on a tablet. The browser fires `beforeinstallprompt` once, early;
// keep it so the Settings screen can offer the install button later.
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: Prompt | null = null;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as Prompt;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((f) => f());
  });
  // The service worker exists only on the hosted site (https), not in the single-file demo.
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost"))
    window.addEventListener("load", () => {
      // Only the static site ships sw.js; the school server version does not, so ask first.
      fetch("sw.js", { method: "HEAD" })
        .then((r) => {
          if (r.ok) return navigator.serviceWorker.register("sw.js");
        })
        .catch(() => {});
    });
}

export const canInstall = () => deferred !== null;
export const installed = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);
export function onInstallChange(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
export async function install() {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  return outcome === "accepted";
}

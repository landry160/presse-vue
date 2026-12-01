"use client";
import { useCallback, useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Enregistre le travailleur de service (en production) et expose l'installation quand le navigateur la propose. */
export function usePwa(onInstalled: () => void) {
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    const onDone = () => { setInstallEvt(null); onInstalled(); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onDone);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).then(async () => {
        const reg = await navigator.serviceWorker.ready;
        const urls = [location.href, ...performance.getEntriesByType("resource").map((r) => r.name)]
          .filter((u) => u.startsWith(location.origin));
        reg.active?.postMessage({ type: "precache", urls });
      }).catch(() => { /* sans travailleur de service, l'app marche en ligne */ });
    }
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onDone); };
  }, [onInstalled]);

  const install = useCallback(async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    await installEvt.userChoice.catch(() => null);
    setInstallEvt(null);
  }, [installEvt]);

  return { canInstall: !!installEvt, install };
}

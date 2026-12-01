"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ToastType } from "@/lib/types";

type Toast = { id: number; msg: string; type: ToastType; leaving?: boolean };
const Ctx = createContext<(msg: string, type?: ToastType) => void>(() => {});
export const useToast = () => useContext(Ctx);

const ICON = {
  success: { I: CircleCheck, cls: "text-ok" },
  error: { I: TriangleAlert, cls: "text-danger" },
  info: { I: Info, cls: "text-accent-foreground" },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);

  const push = useCallback((msg: string, type: ToastType = "success") => {
    const id = ++next.current;
    const life = type === "success" ? 2800 : 5000;
    setToasts((t) => [...t.slice(-2), { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x))), life);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), life + 250);
  }, []);

  return (
    <Ctx.Provider value={push}>
      {children}
      {/* Ordinateur : en bas à droite, loin de l'en-tête. Téléphone : sous l'en-tête, loin de la barre de zoom. */}
      <div className="fixed z-[90] inset-x-3 top-[calc(env(safe-area-inset-top)+4rem)] sm:top-auto sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-4 sm:w-[380px] flex flex-col gap-2 pointer-events-none" aria-live="polite" id="toast-stack">
        {toasts.map(({ id, msg, type, leaving }) => {
          const { I, cls } = ICON[type];
          return (
            <div key={id} role={type === "error" ? "alert" : "status"}
              className="pointer-events-auto rounded-md bg-card border border-border shadow-pop px-3.5 py-3 flex items-start gap-2.5 anim-in transition-all duration-200"
              style={leaving ? { opacity: 0, transform: "translateY(6px)" } : undefined}>
              <I className={`w-[18px] h-[18px] shrink-0 mt-px ${cls}`} />
              <p className="text-sm leading-snug flex-1">{msg}</p>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

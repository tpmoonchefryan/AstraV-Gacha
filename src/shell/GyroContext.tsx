import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTcrnGyro, type TcrnGyroController } from "@tcrn/ui-react/approved";

const preferenceKey = "astrav-gacha.gyro";
interface GyroPreference {
  controller: TcrnGyroController;
  preferred: boolean;
  supported: boolean;
  denied: boolean;
  setPreferred: (enabled: boolean) => void;
}
const GyroContext = createContext<GyroPreference | null>(null);

export function GyroProvider({ children }: { children: ReactNode }) {
  const { controller, supported, needsPermission, state } = useTcrnGyro();
  const [preferred, setPreference] = useState(() => {
    try { return localStorage.getItem(preferenceKey) !== "off"; } catch { return true; }
  });
  const requested = useRef(false);
  const wanted = useRef(preferred);
  const requestMotion = useCallback(() => {
    if (!wanted.current || !supported || requested.current) return;
    requested.current = true;
    void controller.enableNative().then(() => {
      if (!wanted.current) controller.disable();
    });
  }, [controller, supported]);

  useEffect(() => {
    if (!preferred || !supported) return;
    if (!needsPermission) {
      requestMotion();
      return;
    }
    function onGesture(event: Event) {
      const el = event.target;
      if (el instanceof Element && el.closest("[data-foil-pack], .av-prep-cta-row, .tcrn-tactile-card")) requestMotion();
    }
    window.addEventListener("pointerup", onGesture, true);
    window.addEventListener("click", onGesture, true);
    return () => {
      window.removeEventListener("pointerup", onGesture, true);
      window.removeEventListener("click", onGesture, true);
    };
  }, [preferred, supported, needsPermission, requestMotion]);

  const setPreferred = useCallback((enabled: boolean) => {
    wanted.current = enabled;
    setPreference(enabled);
    try { localStorage.setItem(preferenceKey, enabled ? "on" : "off"); } catch { /* private storage */ }
    requested.current = false;
    if (enabled) requestMotion();
    else controller.disable();
  }, [controller, requestMotion]);
  const value = useMemo(() => ({
    controller, preferred, supported, denied: state.mode === "denied", setPreferred,
  }), [controller, preferred, supported, state.mode, setPreferred]);
  return <GyroContext.Provider value={value}>{children}</GyroContext.Provider>;
}

export function useGyroPreference() {
  const value = useContext(GyroContext);
  if (!value) throw new Error("GyroProvider is required");
  return value;
}

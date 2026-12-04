import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createGachaSoundEngine, type GachaSoundEngine } from "../audio";

const SOUND_PREF_KEY = "astrav-gacha.sfx";

interface SoundContextValue {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  toggle: () => void;
  sfx: GachaSoundEngine;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== "off";
    } catch {
      return true;
    }
  });

  const engineRef = useRef<GachaSoundEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = createGachaSoundEngine({ initialEnabled: enabled });
  }
  const sfx = engineRef.current;

  // Unlock AudioContext seamlessly on the first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      if (sfx.isEnabled()) sfx.unlock();
    };
    window.addEventListener("pointerdown", unlockOnce, { capture: true, passive: true });
    window.addEventListener("keydown", unlockOnce, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnce, true);
      window.removeEventListener("keydown", unlockOnce, true);
    };
  }, [sfx]);

  const setEnabled = useCallback(
    (next: boolean) => {
      setEnabledState(next);
      sfx.setEnabled(next);
      try {
        localStorage.setItem(SOUND_PREF_KEY, next ? "on" : "off");
      } catch {
        // Ignore restricted storage
      }
      if (next) {
        sfx.unlock();
        sfx.playUiTap();
      }
    },
    [sfx],
  );

  const toggle = useCallback(() => {
    setEnabled(!enabled);
  }, [enabled, setEnabled]);

  const value = useMemo<SoundContextValue>(
    () => ({ enabled, setEnabled, toggle, sfx }),
    [enabled, setEnabled, toggle, sfx],
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error("useSound must be used inside SoundProvider");
  return ctx;
}

"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { usePrefs } from "@/state/prefs";
import { Tooltip } from "@/components/ui/misc";

const query = "(prefers-color-scheme: dark)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(query);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function useResolvedTheme(): "light" | "dark" {
  const pref = usePrefs((s) => s.theme);
  const systemDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
  return pref === "system" ? (systemDark ? "dark" : "light") : pref;
}

export function ThemeSync() {
  const theme = useResolvedTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b1220" : "#f7f9fc");
  }, [theme]);
  return null;
}

export function ThemeToggle() {
  const pref = usePrefs((s) => s.theme);
  const set = usePrefs((s) => s.set);
  const next = pref === "light" ? "dark" : pref === "dark" ? "system" : "light";
  const Icon = pref === "light" ? Sun : pref === "dark" ? Moon : Monitor;
  const label = { light: "Light theme", dark: "Dark theme", system: "System theme" }[pref];
  return (
    <Tooltip label={`${label}. Switch to ${next}`}>
      <button
        type="button"
        onClick={() => set({ theme: next })}
        aria-label={`${label}. Switch to ${next} theme`}
        className="grid size-9 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-hover hover:text-ink [&_svg]:size-[18px]"
      >
        <Icon />
      </button>
    </Tooltip>
  );
}

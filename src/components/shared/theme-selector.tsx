"use client";

import { useId, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { SunMoon } from "lucide-react";

type Appearance = "light" | "dark" | "system";

const STORAGE_KEY = "proofwork-appearance";

function isAppearance(value: string | null | undefined): value is Appearance {
  return value === "light" || value === "dark" || value === "system";
}

function applyAppearance(appearance: Appearance, prefersDark: boolean) {
  const isDark = appearance === "dark" || (appearance === "system" && prefersDark);
  const root = document.documentElement;
  root.dataset.theme = isDark ? "dark" : "light";
  root.dataset.appearance = appearance;
  root.style.colorScheme = isDark ? "dark" : "light";
}

function getAppearanceSnapshot(): Appearance {
  const appearance = document.documentElement.dataset.appearance;
  return isAppearance(appearance) ? appearance : "system";
}

function subscribeToAppearance(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function syncSystemAppearance() {
    if (document.documentElement.dataset.appearance === "system") {
      applyAppearance("system", media.matches);
      onChange();
    }
  }

  function syncStoredAppearance(event: StorageEvent) {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const next = isAppearance(event.newValue) ? event.newValue : "system";
    applyAppearance(next, media.matches);
    onChange();
  }

  window.addEventListener("proofwork-appearance-change", onChange);
  window.addEventListener("storage", syncStoredAppearance);
  media.addEventListener("change", syncSystemAppearance);

  return () => {
    window.removeEventListener("proofwork-appearance-change", onChange);
    window.removeEventListener("storage", syncStoredAppearance);
    media.removeEventListener("change", syncSystemAppearance);
  };
}

export function ThemeSelector({ className = "" }: { className?: string }) {
  const appearance = useSyncExternalStore(subscribeToAppearance, getAppearanceSnapshot, () => "system");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const storageStatusId = useId();

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as Appearance;
    applyAppearance(next, window.matchMedia("(prefers-color-scheme: dark)").matches);
    window.dispatchEvent(new Event("proofwork-appearance-change"));
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch (error) {
      setStorageUnavailable(true);
      console.warn("Unable to save the appearance preference.", error);
    }
  }

  return (
    <label className={`inline-flex h-9 items-center gap-1.5 rounded-lg border border-surface-200 bg-white px-2 text-sm text-navy-800 ${className}`}>
      <SunMoon size={16} aria-hidden="true" className="shrink-0 text-accent-700" />
      <select
        aria-label="Color appearance"
        aria-describedby={storageUnavailable ? storageStatusId : undefined}
        value={appearance}
        onChange={handleChange}
        className="h-full cursor-pointer bg-transparent text-xs font-medium text-navy-800 outline-none"
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
      {storageUnavailable && <span id={storageStatusId} className="sr-only" role="status">Appearance is active but cannot be saved in this browser.</span>}
    </label>
  );
}

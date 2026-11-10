"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useId, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { isPublicCatalogPath, normalizeThemePreference, resolveTheme, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";

const themeEvent = "nexus-theme-change";

function getPreference(): ThemePreference {
  return normalizeThemePreference(document.documentElement.dataset.themePreference);
}

function applyPreference(preference: ThemePreference) {
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = resolveTheme(preference, window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.style.colorScheme = root.dataset.theme;
  window.dispatchEvent(new Event(themeEvent));
}

function subscribe(callback: () => void) {
  window.addEventListener(themeEvent, callback);
  return () => window.removeEventListener(themeEvent, callback);
}

function savePreference(preference: ThemePreference) {
  try { localStorage.setItem(THEME_STORAGE_KEY, preference); } catch { /* Allow changes even when storage is unavailable. */ }
  applyPreference(preference);
}

export function ThemeMenuOptions() {
  const preference = useSyncExternalStore(subscribe, getPreference, () => "system" as const);
  const headingId = useId();
  return <div role="group" aria-labelledby={headingId} className="mt-1.5 border-y border-line py-2">
    <p id={headingId} className="px-3 py-1.5 text-xs font-semibold text-muted">Apariencia</p>
    {([
      { value: "light", label: "Claro", icon: Sun },
      { value: "dark", label: "Oscuro", icon: Moon },
      { value: "system", label: "Sistema", icon: Monitor },
    ] as const).map(({ value, label, icon: Icon }) => <button
      key={value}
      type="button"
      role="menuitemradio"
      aria-checked={preference === value}
      onClick={() => savePreference(value)}
      className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-brand-50 focus:bg-brand-50 ${preference === value ? "bg-brand-50 text-brand-800" : "text-ink"}`}
    >
      <Icon aria-hidden="true" className="size-4" />{label}
      {preference === value && <Check aria-hidden="true" className="ml-auto size-4" />}
    </button>)}
  </div>;
}

export function ThemeController() {
  const pathname = usePathname();
  useEffect(() => {
    const publicCatalog = isPublicCatalogPath(pathname);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function systemChanged() {
      if (getPreference() === "system") applyPreference("system");
    }
    function storageChanged(event: StorageEvent) {
      if (event.key === THEME_STORAGE_KEY || event.key === null) applyPreference(publicCatalog ? "system" : normalizeThemePreference(event.newValue));
    }
    let preference = getPreference();
    try { preference = normalizeThemePreference(localStorage.getItem(THEME_STORAGE_KEY)); } catch { /* Retain the in-memory preference if storage is blocked. */ }
    applyPreference(publicCatalog ? "system" : preference);
    media.addEventListener("change", systemChanged);
    window.addEventListener("storage", storageChanged);
    return () => {
      media.removeEventListener("change", systemChanged);
      window.removeEventListener("storage", storageChanged);
    };
  }, [pathname]);
  return null;
}

export function ThemeSelect() {
  const id = useId();
  const preference = useSyncExternalStore(subscribe, getPreference, () => "system" as const);
  const Icon = preference === "dark" ? Moon : preference === "light" ? Sun : Monitor;
  return <div className="relative inline-flex shrink-0 items-center">
    <label htmlFor={id} className="sr-only">Tema de apariencia</label>
    <Icon aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted" />
    <select id={id} value={preference} onChange={event => {
      savePreference(normalizeThemePreference(event.target.value));
    }} className="h-11 max-w-32 cursor-pointer rounded-xl border border-line bg-surface pr-2 pl-9 text-sm font-medium text-ink transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2">
      <option value="light">Claro</option><option value="dark">Oscuro</option><option value="system">Sistema</option>
    </select>
  </div>;
}

export function ThemeChoices() {
  const preference = useSyncExternalStore(subscribe, getPreference, () => "system" as const);
  const id = useId();
  return <div role="group" aria-labelledby={id}>
    <p id={id} className="mb-2 text-xs font-semibold">Apariencia</p>
    <div className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-canvas p-1">
      {([
        { value: "light", label: "Claro", icon: Sun },
        { value: "dark", label: "Oscuro", icon: Moon },
        { value: "system", label: "Sistema", icon: Monitor },
      ] as const).map(({ value, label, icon: Icon }) => <button key={value} type="button" aria-pressed={preference === value} onClick={() => savePreference(value)} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold ${preference === value ? "bg-surface text-brand-800 shadow-sm ring-1 ring-line" : "text-muted hover:bg-surface"}`}><Icon aria-hidden="true" className="size-4" />{label}</button>)}
    </div>
    <p className="mt-2 text-xs text-muted">Sistema sigue la apariencia de tu dispositivo.</p>
  </div>;
}

export type ThemePreference = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "nexus-theme";
export const CATALOG_THEME_STORAGE_KEY = "nexus-catalog-theme";

export function catalogThemePreference(value: unknown): "light" | "dark" {
  return value === "dark" ? "dark" : "light";
}

export function isPublicCatalogPath(pathname: string): boolean {
  return pathname === "/productos" || pathname.startsWith("/productos/");
}

export function normalizeThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): "light" | "dark" {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

// Runs before paint, including when storage is blocked by browser privacy settings.
export const THEME_INIT_SCRIPT = `(function(){var c=/^\\/productos(?:\\/|$)/.test(window.location?.pathname||"");var p=c?"light":"system";try{var v=localStorage.getItem(c?"${CATALOG_THEME_STORAGE_KEY}":"${THEME_STORAGE_KEY}");if(v==="light"||v==="dark")p=v}catch(e){}var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.themePreference=p;r.dataset.theme=d?"dark":"light";r.style.colorScheme=r.dataset.theme})()`;

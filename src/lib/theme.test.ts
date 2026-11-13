import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { CATALOG_THEME_STORAGE_KEY, catalogThemePreference, isPublicCatalogPath, normalizeThemePreference, resolveTheme, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "./theme";

describe("theme preferences", () => {
  it("scopes customer appearance to catalog routes only", () => {
    expect(isPublicCatalogPath("/productos")).toBe(true);
    expect(isPublicCatalogPath("/productos/pieza")).toBe(true);
    expect(isPublicCatalogPath("/productos-internos")).toBe(false);
    expect(isPublicCatalogPath("/catalogo")).toBe(false);
  });
  it.each(["/productos", "/productos/pieza", "/productos/lista"])("defaults to light on %s independently of the device and administrator preference", pathname => {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: (key: string) => key === THEME_STORAGE_KEY ? "dark" : null },
      window: { location: { pathname }, matchMedia: () => ({ matches: true }) },
      document: { documentElement: root },
    });
    expect(root.dataset.themePreference).toBe("light");
    expect(root.dataset.theme).toBe("light");
  });
  it.each(["light", "dark"])("restores the catalog choice %s before paint", preference => {
    for (const pathname of ["/productos", "/productos/pieza", "/productos/lista"]) {
      const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
      runInNewContext(THEME_INIT_SCRIPT, {
        localStorage: { getItem: (key: string) => { expect(key).toBe(CATALOG_THEME_STORAGE_KEY); return preference; } },
        window: { location: { pathname }, matchMedia: () => ({ matches: true }) },
        document: { documentElement: root },
      });
      expect(root.dataset.theme).toBe(preference);
    }
  });
  it("limits public appearance to explicit light or dark, defaulting to light", () => {
    expect(catalogThemePreference("dark")).toBe("dark");
    for (const value of [null, undefined, "light", "system", "invalid"]) expect(catalogThemePreference(value)).toBe("light");
  });
  it("defaults the catalog to light even if storage is blocked", () => {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: () => { throw new Error("Storage blocked"); } },
      window: { location: { pathname: "/productos/lista" }, matchMedia: () => ({ matches: true }) },
      document: { documentElement: root },
    });
    expect(root.dataset.theme).toBe("light");
  });
  it("accepts explicit themes and safely falls back to the system", () => {
    expect(normalizeThemePreference("light")).toBe("light");
    expect(normalizeThemePreference("dark")).toBe("dark");
    for (const value of [null, undefined, "system", "invalid", "<script>"]) expect(normalizeThemePreference(value)).toBe("system");
  });

  it("uses system appearance only when there is no explicit preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it.each([
    ["dark", false, "dark"], ["light", true, "light"],
    [null, true, "dark"], ["system", false, "light"], ["invalid", true, "dark"],
  ])("applies stored preference %s before paint", (stored, systemDark, expected) => {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: (key: string) => { expect(key).toBe(THEME_STORAGE_KEY); return stored; } },
      window: { matchMedia: () => ({ matches: systemDark }) },
      document: { documentElement: root },
    });
    expect(root.dataset.theme).toBe(expected);
    expect(root.style.colorScheme).toBe(expected);
    expect(root.dataset.themePreference).toBe(normalizeThemePreference(stored));
  });

  it("still initializes the system theme when storage is blocked", () => {
    const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
    runInNewContext(THEME_INIT_SCRIPT, {
      localStorage: { getItem: () => { throw new Error("Storage blocked"); } },
      window: { matchMedia: () => ({ matches: true }) }, document: { documentElement: root },
    });
    expect(root.dataset.themePreference).toBe("system");
    expect(root.dataset.theme).toBe("dark");
  });
});

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
function variables(block: string) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map(match => [match[1], match[2]]));
}
const light = variables(css.match(/:root\s*\{([^}]+)\}/)![1]);
const dark = { ...light, ...variables(css.match(/:root\[data-theme="dark"\]\s*\{([^}]+)\}/)![1]) };

it("compiles adaptive text colors separately from solid button backgrounds", async () => {
  const theme = css.match(/@theme inline\s*\{[^}]+\}/)![0];
  const compiler = await compile(`${theme}\n@tailwind utilities;`);
  const generated = compiler.build(["text-brand-700", "text-brand-800", "text-brand-950", "bg-brand-700"]);
  expect(generated).toMatch(/\.text-brand-700\s*\{\s*color: var\(--brand-text\)/);
  expect(generated).toMatch(/\.text-brand-800\s*\{\s*color: var\(--brand-text-strong\)/);
  expect(generated).toMatch(/\.text-brand-950\s*\{\s*color: var\(--ink\)/);
  expect(generated).toMatch(/\.bg-brand-700\s*\{\s*background-color: var\(--brand-700\)/);
});

function luminance(hex: string) {
  const channels = [1, 3, 5].map(start => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe.each([["light", light], ["dark", dark]] as const)("%s theme contrast", (_, palette) => {
  it("meets WCAG AA for primary, secondary and branded text on common surfaces", () => {
    for (const foreground of ["ink", "muted", "brand-text", "brand-text-strong"]) {
      for (const background of ["canvas", "surface", "brand-50", "brand-100", "neutral-soft"]) {
        expect(contrast(palette[foreground], palette[background]), `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("meets WCAG AA for status labels, solid actions and accent text", () => {
    for (const status of ["danger", "success", "warning"]) {
      expect(contrast(palette[`${status}-text`], palette[`${status}-soft`]), status).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette[`${status}-text`], palette.surface), `${status} on surface`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(palette["danger-text"], palette["danger-hover"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette["accent-700"], palette["accent-100"])).toBeGreaterThanOrEqual(4.5);
    for (const background of ["brand-700", "brand-800", "brand-900", "brand-950", "danger-solid", "danger-solid-hover"]) {
      expect(contrast("#ffffff", palette[background]), `white on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast("#001f3d", palette["accent-500"])).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps keyboard focus visible against both canvas and cards", () => {
    for (const background of ["canvas", "surface"]) expect(contrast(palette.focus, palette[background])).toBeGreaterThanOrEqual(3);
  });
});

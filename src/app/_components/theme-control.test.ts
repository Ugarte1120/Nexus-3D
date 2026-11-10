import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeChoices, ThemeMenuOptions, ThemeSelect } from "./theme-control";

describe("theme controls", () => {
  it("offers direct touch-friendly appearance choices in mobile navigation", () => {
    const html = renderToStaticMarkup(createElement(ThemeChoices));
    expect(html.match(/aria-pressed=/g)).toHaveLength(3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain("Sistema sigue la apariencia de tu dispositivo.");
  });
  it("renders three keyboard-addressable choices in the profile menu", () => {
    const html = renderToStaticMarkup(createElement(ThemeMenuOptions));
    expect(html).toContain("Apariencia");
    expect(html.match(/role="menuitemradio"/g)).toHaveLength(3);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-checked="true"[^>]*>[\s\S]*?Sistema/);
    for (const label of ["Claro", "Oscuro", "Sistema"]) expect(html).toContain(label);
    expect(html).not.toContain("<select");
  });

  it("keeps the standalone selector available outside the dashboard", () => {
    const html = renderToStaticMarkup(createElement(ThemeSelect));
    expect(html).toContain("Tema de apariencia");
    expect(html).toContain("<select");
    expect(html).toContain('value="system" selected=""');
  });
});

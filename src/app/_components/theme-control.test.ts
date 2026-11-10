import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeMenuOptions, ThemeSelect } from "./theme-control";

describe("theme controls", () => {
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

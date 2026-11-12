import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CategoryFormState } from "./category-actions";

const mocks = vi.hoisted(() => ({ state: {} as CategoryFormState, pending: false }));
vi.mock("./category-actions", () => ({ saveProductCategories: vi.fn() }));
vi.mock("react", async original => ({ ...await original<typeof import("react")>(), useActionState: () => [mocks.state, vi.fn(), mocks.pending] }));
import { CategoryManager } from "./category-manager";

const render = () => renderToStaticMarkup(createElement(CategoryManager, { categories: [
  { id: "active", name: "Figuras", isActive: true, productCount: 2 },
  { id: "inactive", name: "Anterior", isActive: false, productCount: 1 },
] }));
beforeEach(() => { mocks.state = {}; mocks.pending = false; });

describe("category configuration", () => {
  it("uses one initially collapsed dropdown for the entire category catalog", () => {
    const html = render();
    expect(html.match(/<details\b/g)).toHaveLength(1);
    expect(html.match(/<summary\b/g)).toHaveLength(1);
    expect(html.match(/<details\b[^>]*>/)?.[0]).not.toMatch(/\sopen(?:\s|=|>)/);
    const summary = html.match(/<summary\b[^>]*>[\s\S]*?<\/summary>/)?.[0];
    expect(summary).toContain("Categorías de productos");
    expect(summary).not.toContain("<input");
    expect(html).toContain('aria-label="Nombre de categoría: Figuras"');
    expect(html).toContain('aria-label="Nombre de categoría: Anterior"');
  });
  it("provides a single general save button and no per-category forms", () => {
    const html = render();
    expect(html.match(/<form\b/g)).toHaveLength(1);
    expect(html.match(/<button\b[^>]*type="submit"/g)).toHaveLength(1);
    expect(html).toContain("Guardar cambios");
    expect(html).toContain("Agregar categoría");
    expect(html).toContain("Los cambios se aplican juntos al guardar.");
  });
  it("uses subtle accessible switches instead of repeated action buttons and state labels", () => {
    const html = render();
    const switches = html.match(/<button\b[^>]*role="switch"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(switches).toHaveLength(2);
    expect(switches[0]).toContain('type="button"');
    expect(switches[0]).toContain('aria-checked="true"');
    expect(switches[0]).toContain('aria-label="Disponibilidad de categoría: Figuras"');
    expect(switches[0]).toContain("bg-emerald-100");
    expect(switches[0]).toContain("translate-x-4");
    expect(switches[1]).toContain('aria-checked="false"');
    expect(switches[1]).toContain("bg-slate-100");
    expect(switches[1]).toContain("translate-x-0");
    expect(html).not.toContain("lucide-power");
    expect(html).not.toContain("bg-orange-600");
    expect(html).not.toMatch(/>\s*(Activa|Inactiva)\s*</);
    expect(html).toContain("2 productos");
  });
  it("disables fields and submission controls while saving", () => {
    mocks.pending = true;
    const html = render();
    expect(html).toMatch(/<input(?=[^>]*aria-label="Nombre de categoría: Figuras")(?=[^>]*disabled="")[^>]*>/);
    expect(html).toMatch(/<button(?=[^>]*type="submit")(?=[^>]*disabled="")[^>]*>/);
    const switches = html.match(/<button\b[^>]*role="switch"[^>]*>/g) ?? [];
    expect(switches).toHaveLength(2);
    switches.forEach(control => expect(control).toContain('disabled=""'));
    expect(html).toContain("Guardando…");
  });
  it("reports failures inline without losing the form", () => {
    mocks.state = { status: "error", message: "Hay categorías con el mismo nombre" };
    expect(render()).toContain('role="alert"');
    expect(render()).toContain("Hay categorías con el mismo nombre");
  });
  it("reports successful updates accessibly", () => {
    mocks.state = { status: "success", message: "Todas las categorías se guardaron" };
    expect(render()).toContain('role="status"');
    expect(render()).toContain("Todas las categorías se guardaron");
  });
});

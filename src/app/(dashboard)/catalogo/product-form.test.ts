import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./actions", () => ({ saveProduct: vi.fn() }));
vi.mock("./image-actions", () => ({ prepareProductImageUploads: vi.fn(), finalizeProductImageUpload: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

import { ProductForm, type ProductFormInitialValues } from "./product-form";

function render(existingImageCount = 0, initialValues?: ProductFormInitialValues, overrides: Partial<ComponentProps<typeof ProductForm>> = {}) {
  return renderToStaticMarkup(createElement(ProductForm, {
    business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 50, defaultMarginPercent: 30 },
    materials: [{ id: "material", name: "PLA", unit: "GRAM", unitCost: 1 }],
    printers: [{ id: "printer", name: "Impresora", machineHourlyCost: 10, powerWatts: 100 }],
    categories: [{ name: "Figuras y miniaturas", isActive: true }, { name: "Retirada", isActive: false }],
    existingImageCount,
    initialValues,
    ...overrides,
  }));
}

describe("product photo controls", () => {
  it("offers catalog categories instead of free text without a management shortcut", () => {
    const html = render();
    expect(html).toMatch(/<select name="category" required=""/);
    expect(html).not.toMatch(/<input name="category"/);
    expect(html).toContain("Figuras y miniaturas");
    expect(html).not.toContain("Retirada");
    expect(html).not.toContain('href="/configuracion#categorias"');
    expect(html).not.toContain("Administrar categorías en Configuración");
  });
  it("keeps the assigned inactive category available while editing", () => {
    const html = render(0, {
      id: "product", name: "Figura", category: "Retirada", description: "", publicDescription: "",
      printerId: "printer", machineMinutes: 1, laborMinutes: 0, additionalCost: 0,
      failureRatePercent: 0, commissionPercent: 0, marginPercent: 30, materials: [],
    });
    expect(html).toContain('<option value="Retirada" selected="">Retirada (inactiva)</option>');
  });
  it("provides a non-submit add-photo button and communicates incremental selection", () => {
    const html = render();
    expect(html).toMatch(/<button type="button"[^>]*>[\s\S]*?Agregar foto<\/button>/);
    expect(html).toContain("0 de 5 fotos");
    expect(html).toContain("sin reemplazar las anteriores");
    expect(html).toContain('aria-label="Agregar fotografías del producto"');
    expect(html).toContain('multiple=""');
  });

  it("disables adding photos when all slots belong to existing photos", () => {
    const html = render(5);
    expect(html).toContain("5 de 5 fotos");
    expect(html).toMatch(/<button type="button" disabled=""[^>]*>[\s\S]*?Agregar foto<\/button>/);
  });
});

const complete: ProductFormInitialValues = {
  id: "product", name: "Figura", category: "Figuras y miniaturas", description: "Nota privada", publicDescription: "",
  printerId: "printer", machineMinutes: 60, laborMinutes: 0, additionalCost: 0,
  failureRatePercent: 10, commissionPercent: 0, marginPercent: 30, materials: [{ materialId: "material", quantity: 2 }],
};

describe("guided product editor presentation", () => {
  it("aligns production controls in shared rows without restoring the removed helper", () => {
    for (const machineTimeUnit of ["minutes", "hours"] as const) {
      const html = render(0, { ...complete, machineTimeUnit });
      expect(html.match(/md:row-span-3 md:grid md:grid-rows-subgrid/g)).toHaveLength(3);
      expect(html).toContain("md:grid-cols-3 md:gap-y-0");
      expect(html).not.toContain("Tiempo por unidad. Usa 0 si no aplica.");
    }
  });
  it("restores hours and a custom price with a warning and separate suggested breakdown", () => {
    const html = render(0, { ...complete, machineMinutes: 90, machineTimeUnit: "hours", manualPrice: "149.50" });
    expect(html).toContain('<option value="hours" selected="">Horas</option>');
    expect(html).toContain('name="machineMinutes" value="90"');
    expect(html).toContain('name="manualPrice" value="149.50"');
    expect(html).toContain("puede no coincidir al 100 %");
    expect(html).toContain("Restablecer precio sugerido");
    expect(html).toContain("Precio público desde (manual)");
    expect(html).toContain("$149.50");
    expect(html).toContain("Vista previa del precio sugerido");
  });
  it("starts with product information open while leaving production and price available on demand", () => {
    const html = render();
    expect(html).toMatch(/<details id="informacion-producto" open=""/);
    expect(html).toMatch(/<details id="fabricacion-producto" class=/);
    expect(html).toMatch(/<details id="precio-producto" class=/);
    expect(html).toContain("0 de 3 secciones con datos capturados");
    expect(html).toContain('aria-label="Secciones del producto"');
    expect(html).toContain('name="materialQuantity"');
    expect(html).toContain('name="marginPercent"');
  });
  it("distinguishes required capture, optional photographs and publishing requirements", () => {
    const html = render();
    expect(html).toContain("(obligatorio)");
    expect(html).toContain("Fotografías del producto (opcional)");
    expect(html).toContain("Necesaria para publicar; opcional para el borrador.");
    expect(html).not.toMatch(/<textarea name="publicDescription"[^>]*required/);
    expect(html).toContain("Guardar borrador deja el producto fuera del catálogo público.");
  });
  it("offers setup links only for missing resources and opens them without leaving the editor", () => {
    const html = render(0, undefined, { materials: [], printers: [], categories: [] });
    for (const href of ["/inventario", "/configuracion#impresoras", "/configuracion#categorias"]) {
      const link = html.match(/<a\b[^>]*>/g)?.find(tag => tag.includes(`href="${href}"`));
      expect(link).toContain('target="_blank"');
      expect(link).toContain('rel="noopener noreferrer"');
    }
    expect(html).toContain("Actualizar recursos");
    expect(html).toMatch(/<button type="submit"[^>]*value="draft"[^>]*disabled=""/);
    expect(html).toContain("Completa los recursos faltantes antes de guardar.");
  });
  it("does not show irrelevant setup links when only one prerequisite is missing", () => {
    const html = render(0, undefined, { printers: [] });
    expect(html).toContain('href="/configuracion#impresoras"');
    expect(html).not.toContain('href="/inventario"');
    expect(html).not.toContain('href="/configuracion#categorias"');
  });
  it("explains incomplete price capture instead of displaying a misleading zero price or margin error", () => {
    const html = render();
    expect(html).toContain("Completa los materiales, la impresora y los tiempos para ver el precio.");
    expect(html).not.toContain("Revisa que la suma de comisión y margen");
    expect(html).toContain(">$0.00</strong>");
    expect(html).not.toContain("Completa los datos");
  });
  it("preserves edit values and shows the unchanged calculation only when capture is complete", () => {
    const html = render(2, complete);
    expect(html).toContain("3 de 3 secciones con datos capturados");
    expect(html).toContain('name="productId" value="product"');
    expect(html).toContain('name="machineMinutes"');
    expect(html).toContain("Nota privada");
    expect(html).toContain("2 de 5 fotos");
    expect(html).toContain("Puedes guardar el borrador. Para publicar, agrega una descripción pública");
    expect(html).toContain("Agregar descripción pública");
    expect(html.match(/<button[^>]*aria-describedby=/g)).toHaveLength(2);
    expect(html).not.toMatch(/<button type="submit"[^>]*\sdisabled=""/);
    expect(html).toContain("$19.02");
  });
  it("does not change save intents, percentage limits, units or native requirements", () => {
    const html = render(0, complete);
    expect(html).toMatch(/<button\b(?=[^>]*name="intent")(?=[^>]*value="draft")[^>]*>/);
    expect(html).toMatch(/<button\b(?=[^>]*name="intent")(?=[^>]*value="publish")[^>]*>/);
    expect(html.match(/max="99.99"/g)).toHaveLength(3);
    expect(html).toMatch(/<input\b(?=[^>]*name="materialQuantity")(?=[^>]*min="0.001")(?=[^>]*step="0.001")(?=[^>]*required="")[^>]*>/);
    expect(html).toContain("Cantidad (g) (obligatoria)");
    expect(html).toContain("text-base");
  });
});

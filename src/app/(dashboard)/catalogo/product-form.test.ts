import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./actions", () => ({ saveProduct: vi.fn() }));
vi.mock("./image-actions", () => ({ prepareProductImageUploads: vi.fn(), finalizeProductImageUpload: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));

import { ProductForm, type ProductFormInitialValues } from "./product-form";

function render(existingImageCount = 0, initialValues?: ProductFormInitialValues) {
  return renderToStaticMarkup(createElement(ProductForm, {
    business: { currencyCode: "MXN", electricityRate: 1, laborHourlyCost: 50, defaultMarginPercent: 30 },
    materials: [{ id: "material", name: "PLA", unit: "GRAM", unitCost: 1 }],
    printers: [{ id: "printer", name: "Impresora", machineHourlyCost: 10, powerWatts: 100 }],
    categories: [{ name: "Figuras y miniaturas", isActive: true }, { name: "Retirada", isActive: false }],
    existingImageCount,
    initialValues,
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

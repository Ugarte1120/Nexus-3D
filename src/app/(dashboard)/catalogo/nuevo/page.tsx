import type { Metadata } from "next";
import { getPrisma } from "@/db/client";
import { requirePrimaryBusiness } from "@/db/primary-business";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { BackToCatalogLink } from "../_components/back-to-catalog-link";
import { ProductForm } from "../product-form";
import { CalculatedProductForm } from "./calculated-product-form";
import { calculatorStorageKey } from "@/domain/pricing/calculator-draft";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const actor = await requireAdministrator();
  const fromCalculator = (await searchParams).desde === "calculadora";
  const business = await requirePrimaryBusiness();
  const prisma = getPrisma();
  const [materials, printers, categories] = await Promise.all([
    prisma.material.findMany({ where: { businessId: business.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.printer.findMany({ where: { businessId: business.id }, orderBy: { name: "asc" } }),
    prisma.productCategory.findMany({ where: { businessId: business.id, isActive: true }, orderBy: { name: "asc" }, select: { name: true, isActive: true } }),
  ]);
  const props = {
    categories,
    business: { currencyCode: business.currencyCode, electricityRate: Number(business.electricityRate), laborHourlyCost: Number(business.laborHourlyCost), defaultMarginPercent: business.defaultMarginBasisPoints / 100 },
    materials: materials.map(material => ({ id: material.id, name: material.name, unit: material.unit, unitCost: Number(material.unitCost) })),
    printers: printers.map(printer => ({ id: printer.id, name: printer.name, machineHourlyCost: Number(printer.machineHourlyCost), powerWatts: printer.powerWatts ?? 0 })),
  };
  const storageKey = calculatorStorageKey(business.id, actor.id);
  return <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 md:px-8 lg:px-10 lg:py-10"><div className="space-y-5"><BackToCatalogLink /><header><p className="section-kicker">Alta de producto</p><h1 className="mt-2 text-3xl font-semibold">Nuevo producto</h1><p className="mt-2 text-sm text-muted">Empieza por la información del producto, continúa con la fabricación y revisa el precio antes de guardar.</p></header></div>{fromCalculator ? <CalculatedProductForm key={storageKey} storageKey={storageKey} {...props} /> : <ProductForm {...props} />}</div>;
}

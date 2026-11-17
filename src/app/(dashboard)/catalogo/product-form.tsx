"use client";

import { ChevronDown, Plus, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import {
  toDisplayedMaterialQuantity,
  toStoredMaterialQuantity,
  type MaterialUnit,
} from "@/domain/catalog/material-quantity";
import { calculatePrice } from "@/domain/pricing/calculate-price";
import { formatMoney } from "@/domain/operations/format";
import { saveProduct, type ProductFormState } from "./actions";
import { prepareProductImageUploads, finalizeProductImageUpload } from "./image-actions";
import { createClient } from "@/lib/supabase/client";
import { MAX_PRODUCT_IMAGES, PRODUCT_IMAGE_STAGING_BUCKET } from "@/domain/catalog/image-upload";
import { appendProductImages } from "@/domain/catalog/image-selection";
import { submitProductWithImages, type ProductImageBatch } from "@/lib/catalog/product-submission";
import { productFormGuidance } from "@/domain/catalog/product-form-guidance";
import { MachineTimeField } from "../_components/machine-time-field";
import { ManualPriceField } from "../_components/manual-price-field";
import { parseManualPrice, type MachineTimeUnit } from "@/domain/pricing/price-selection";

type MaterialOption = {
  id: string;
  name: string;
  unit: MaterialUnit;
  unitCost: number;
};

type PrinterOption = {
  id: string;
  name: string;
  machineHourlyCost: number;
  powerWatts: number;
};

export type ProductFormInitialValues = {
  id?: string;
  name: string;
  category: string;
  description: string;
  publicDescription: string;
  printerId: string;
  machineMinutes: number;
  machineTimeUnit?: MachineTimeUnit;
  manualPrice?: string;
  laborMinutes: number;
  additionalCost: number;
  failureRatePercent: number;
  commissionPercent: number;
  marginPercent: number;
  materials: Array<{ materialId: string; quantity: number }>;
};

type ProductFormProps = {
  business: {
    currencyCode: string;
    electricityRate: number;
    laborHourlyCost: number;
    defaultMarginPercent: number;
  };
  initialValues?: ProductFormInitialValues;
  materials: MaterialOption[];
  printers: PrinterOption[];
  categories: Array<{ name: string; isActive: boolean }>;
  existingImageCount?: number;
};

const initialState: ProductFormState = {};
const fieldClass =
  "mt-2 h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 sm:h-11 sm:text-sm";
const textAreaClass = `${fieldClass} min-h-28 resize-y py-3`;
const unitLabels = {
  GRAM: "g",
  KILOGRAM: "g",
  MILLILITER: "ml",
  UNIT: "unidad(es)",
};

type NumericInputValue = number | "";
type MaterialRow = { materialId: string; quantity: NumericInputValue };

function FieldLabel({
  children,
  help,
  required,
}: {
  children: React.ReactNode;
  help?: string;
  required?: boolean;
}) {
  return (
    <span className="block text-sm font-semibold text-ink">
      {children}
      {required && <span className="ml-1 text-xs font-normal text-muted">(obligatorio)</span>}
      {help ? <span className="mt-1 block text-xs font-normal leading-5 text-muted">{help}</span> : null}
    </span>
  );
}

function ProductSection({ id, step, title, captured, initialOpen = false, children }: { id: string; step: number; title: string; captured: boolean; initialOpen?: boolean; children: ReactNode }) {
  return <details id={id} open={initialOpen} className="surface-card group/product-section scroll-mt-24 overflow-hidden">
    <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-3 px-5 py-5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-500 sm:px-6 [&::-webkit-details-marker]:hidden">
      <div><p className="section-kicker">Paso {step} · {captured ? "Datos capturados" : "Pendiente"}</p><h2 className="mt-1 text-lg font-semibold sm:text-xl">{title}</h2></div>
      <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform group-open/product-section:rotate-180 motion-reduce:transition-none" />
    </summary>
    <div className="border-t border-line">{children}</div>
  </details>;
}

function revealSection(id: string) {
  const section = document.getElementById(id);
  if (section instanceof HTMLDetailsElement) section.open = true;
}

export function ProductForm({ business, initialValues, materials, printers, categories, existingImageCount = 0 }: ProductFormProps) {
  const router = useRouter();
  const hasProductionInputs = materials.length > 0 && printers.length > 0;
  const saveHelpId = useId();
  const defaults = initialValues ?? {
    id: undefined,
    name: "",
    category: "",
    description: "",
    publicDescription: "",
    printerId: printers[0]?.id ?? "",
    machineMinutes: "" as const,
    laborMinutes: "" as const,
    additionalCost: "" as const,
    failureRatePercent: 10,
    commissionPercent: "" as const,
    marginPercent: business.defaultMarginPercent,
    materials: [{ materialId: materials[0]?.id ?? "", quantity: "" as const }],
  };
  const batch = useRef<ProductImageBatch>({ files: [] });
  const [information, setInformation] = useState({ name: defaults.name, category: defaults.category, publicDescription: defaults.publicDescription, description: defaults.description });
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadProgress, setUploadProgress] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [state, formAction, pending] = useActionState(async (previous: ProductFormState, form: FormData) => {
    const result = await submitProductWithImages(previous, form, batch.current, {
      prepare: prepareProductImageUploads,
      upload: (ticket, file) => createClient().storage.from(PRODUCT_IMAGE_STAGING_BUCKET)
        .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type }),
      finalize: finalizeProductImageUpload,
      save: saveProduct,
      onPublished: () => router.replace("/catalogo"),
    }, setUploadProgress);
    if (result.status === "success") {
      batch.current = { files: [] };
      setImageFiles([]);
      if (fileInput.current) fileInput.current.value = "";
    }
    return result;
  }, initialState);
  const [rows, setRows] = useState<MaterialRow[]>(() =>
    defaults.materials.map((row) => {
      const material = materials.find((candidate) => candidate.id === row.materialId);
      return {
        ...row,
        quantity:
          row.quantity === "" || !material
            ? row.quantity
            : toDisplayedMaterialQuantity(row.quantity, material.unit),
      };
    }),
  );
  const [printerId, setPrinterId] = useState(defaults.printerId);
  const [machineMinutes, setMachineMinutes] = useState<NumericInputValue>(defaults.machineMinutes);
  const [machineTimeUnit, setMachineTimeUnit] = useState<MachineTimeUnit>(initialValues?.machineTimeUnit ?? "minutes");
  const [manualPrice, setManualPrice] = useState(initialValues?.manualPrice ?? "");
  const [laborMinutes, setLaborMinutes] = useState<NumericInputValue>(defaults.laborMinutes);
  const [additionalCost, setAdditionalCost] = useState<NumericInputValue>(defaults.additionalCost);
  const [failureRate, setFailureRate] = useState<NumericInputValue>(defaults.failureRatePercent);
  const [commission, setCommission] = useState<NumericInputValue>(defaults.commissionPercent);
  const [margin, setMargin] = useState<NumericInputValue>(defaults.marginPercent);
  const [imageError, setImageError] = useState("");
  const currentImageCount = defaults.id ? existingImageCount : state.imageCount ?? existingImageCount;

  const imagePreviews = useMemo(
    () => imageFiles.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [imageFiles],
  );

  useEffect(
    () => () => imagePreviews.forEach((previewImage) => URL.revokeObjectURL(previewImage.url)),
    [imagePreviews],
  );

  const preview = useMemo(() => {
    try {
      const printer = printers.find((candidate) => candidate.id === printerId);
      if (!printer) return null;
      const materialCost = rows.reduce((sum, row) => {
        const material = materials.find((candidate) => candidate.id === row.materialId);
        if (!material) return sum;
        const storedQuantity = toStoredMaterialQuantity(
          Number(row.quantity || 0),
          material.unit,
        );
        return sum + material.unitCost * storedQuantity;
      }, 0);
      return calculatePrice({
        materialCostCents: Math.round(materialCost * 100),
        machineMinutes: Number(machineMinutes || 0),
        machineHourlyCostCents: Math.round(printer.machineHourlyCost * 100),
        powerWatts: printer.powerWatts,
        electricityRateCentsPerKwh: Math.round(business.electricityRate * 100),
        laborMinutes: Number(laborMinutes || 0),
        laborHourlyCostCents: Math.round(business.laborHourlyCost * 100),
        additionalCostCents: Math.round(Number(additionalCost || 0) * 100),
        failureRateBasisPoints: Math.round(Number(failureRate || 0) * 100),
        salesCommissionBasisPoints: Math.round(Number(commission || 0) * 100),
        targetMarginBasisPoints: Math.round(Number(margin || 0) * 100),
      });
    } catch {
      return null;
    }
  }, [additionalCost, business, commission, failureRate, laborMinutes, machineMinutes, margin, materials, printerId, printers, rows]);

  const money = (cents: number) => formatMoney(cents / 100, business.currencyCode);
  const availableCategories = categories.filter(category => category.isActive || category.name === defaults.category);
  const guide = productFormGuidance({ ...information, categoryNames: availableCategories.map(category => category.name), rows, materialIds: materials.map(material => material.id), printerId, printerIds: printers.map(printer => printer.id), machineMinutes, laborMinutes, additionalCost, failureRate, commission, margin });
  const displayPreview = guide.priceReady ? preview : null;
  let publicPriceCents: number | null = displayPreview?.suggestedPriceCents ?? null;
  try { publicPriceCents = parseManualPrice(manualPrice) ?? publicPriceCents; } catch { publicPriceCents = null; }
  const saveHelp = pending ? "Espera a que termine el guardado y la carga de imágenes."
    : !hasProductionInputs || !availableCategories.length ? "Completa los recursos faltantes antes de guardar."
      : guide.next ? `Revisa ${guide.next.label.toLowerCase()}: ${guide.next.missing.join(", ")}.`
        : !preview ? guide.priceHelp
          : !information.publicDescription.trim() ? "Puedes guardar el borrador. Para publicar, agrega una descripción pública en Producto."
            : "Datos capturados. Revisa el precio y elige guardar como borrador o publicar.";

  return (
    <form action={formAction} className="space-y-6" onInvalidCapture={event => {
      let details = (event.target as HTMLElement).closest("details");
      while (details) { details.open = true; details = details.parentElement?.closest("details") ?? null; }
    }}>
      <div className="space-y-3">
        <p className="text-sm text-muted">Completa las tres secciones; puedes abrirlas sin perder lo escrito. Los campos marcados como obligatorios también se necesitan para guardar un borrador.</p>
        <p className="text-xs text-muted">Guardar borrador deja el producto fuera del catálogo público. Guardar y publicar lo hace visible para los clientes.</p>
        <nav aria-label="Secciones del producto" className="grid gap-2 sm:grid-cols-3">{guide.sections.map((section, index) => <a key={section.id} href={`#${section.id}`} onClick={() => revealSection(section.id)} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-brand-800"><span>{index + 1}. {section.label}</span><span className="text-xs font-normal text-muted">{section.missing.length ? "Pendiente" : "Datos capturados"}</span></a>)}</nav>
        <p role="status" className="text-xs text-muted">{guide.captured} de 3 secciones con datos capturados. El producto se valida al guardar.</p>
      </div>
      {state.productId || defaults.id ? <input type="hidden" name="productId" value={state.productId ?? defaults.id} /> : null}
      {!hasProductionInputs || !availableCategories.length ? (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <p className="font-semibold">Completa los recursos para este producto</p>
          <p className="mt-2">Abre los recursos faltantes en otra pestaña. Después vuelve aquí y actualiza las opciones sin borrar lo escrito ni las fotos seleccionadas.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!materials.length && <Link href="/inventario" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-current px-3 font-semibold">Registrar material (otra pestaña)</Link>}
            {!printers.length && <Link href="/configuracion#impresoras" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-current px-3 font-semibold">Registrar impresora (otra pestaña)</Link>}
            {!availableCategories.length && <Link href="/configuracion#categorias" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-current px-3 font-semibold">Registrar categoría (otra pestaña)</Link>}
            <button type="button" disabled={pending} onClick={() => router.refresh()} className="min-h-11 rounded-xl border border-current px-3 font-semibold">Actualizar recursos</button>
          </div>
        </div>
      ) : null}

      <ProductSection id="informacion-producto" step={1} title="Información del producto" captured={!guide.sections[0].missing.length} initialOpen>
        <div className="grid gap-5 px-6 py-6 md:grid-cols-2">
          <label><FieldLabel required help="Un nombre corto y reconocible para el catálogo.">Nombre del producto</FieldLabel><input name="name" required maxLength={140} value={information.name} onChange={event => setInformation(current => ({ ...current, name: event.target.value }))} className={fieldClass} /></label>
          <label><FieldLabel required help="Selecciona una categoría del catálogo del negocio.">Categoría</FieldLabel><select name="category" required value={information.category} onChange={event => setInformation(current => ({ ...current, category: event.target.value }))} className={fieldClass}><option value="">Selecciona una categoría</option>{availableCategories.map(category => <option key={category.name} value={category.name}>{category.name}{category.isActive ? "" : " (inactiva)"}</option>)}</select></label>
          <label className="md:col-span-2"><FieldLabel help="Necesaria para publicar; opcional para el borrador. Explica tamaño, uso, acabado y opciones de personalización.">Descripción pública</FieldLabel><textarea name="publicDescription" maxLength={3000} value={information.publicDescription} onChange={event => setInformation(current => ({ ...current, publicDescription: event.target.value }))} className={textAreaClass} /></label>
          <details className="rounded-xl border border-line p-4 md:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-brand-800">Notas internas (opcional)</summary><label className="mt-3 block"><FieldLabel help="Los clientes no verán este contenido.">Indicaciones de fabricación</FieldLabel><textarea name="description" maxLength={1000} value={information.description} onChange={event => setInformation(current => ({ ...current, description: event.target.value }))} className={textAreaClass} /></label></details>
          <div className="md:col-span-2">
            <FieldLabel help="Puedes subir hasta cinco archivos JPG, PNG o WebP de máximo 5 MB cada uno.">
              Fotografías del producto (opcional)
            </FieldLabel>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              aria-label="Agregar fotografías del producto"
              disabled={pending || currentImageCount + imageFiles.length >= MAX_PRODUCT_IMAGES}
              onChange={(event) => {
                const selectedFiles = Array.from(event.currentTarget.files ?? []);
                event.currentTarget.value = "";
                if (!selectedFiles.length) return;
                const selection = appendProductImages(batch.current.files, selectedFiles, currentImageCount);
                setImageError(selection.error);
                if (selection.files !== batch.current.files) {
                  setImageFiles(selection.files);
                  batch.current = { files: selection.files };
                }
              }}
              className="sr-only"
            />
            <button type="button" onClick={() => fileInput.current?.click()} disabled={pending || currentImageCount + imageFiles.length >= MAX_PRODUCT_IMAGES} className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-4 py-3 text-sm font-semibold text-brand-800 transition hover:border-brand-500 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50">
              <Plus aria-hidden="true" className="size-5 shrink-0" />Agregar foto
            </button>
            <p aria-live="polite" className="mt-2 text-xs leading-5 text-muted">{currentImageCount + imageFiles.length} de {MAX_PRODUCT_IMAGES} fotos · Puedes tomar otra foto o elegir de tu galería sin reemplazar las anteriores.</p>
            {imageError ? <span role="alert" className="mt-2 block text-xs font-medium text-red-600">{imageError}</span> : null}
            {imagePreviews.length ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {imagePreviews.map(({ file, url }, index) => (
                  <div key={url} className="min-w-0">
                    <div className="relative aspect-square overflow-hidden rounded-xl border border-line bg-brand-50">
                      <Image src={url} alt={`Vista previa de ${file.name}`} fill unoptimized sizes="160px" className="object-cover" />
                      <button type="button" aria-label={`Quitar foto ${index + 1}: ${file.name}`} disabled={pending} onClick={() => {
                        const files = batch.current.files.filter((_, fileIndex) => fileIndex !== index);
                        batch.current = { files };
                        setImageFiles(files);
                        setImageError("");
                      }} className="absolute right-1 top-1 grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-surface text-red-700 shadow-sm transition hover:bg-red-50 disabled:opacity-50"><X aria-hidden="true" className="size-4" /></button>
                    </div>
                    <span className="mt-1.5 block truncate text-xs text-muted">{file.name}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </ProductSection>

      <ProductSection id="fabricacion-producto" step={2} title="Fabricación por unidad" captured={!guide.sections[1].missing.length}>
        <div className="space-y-5 px-6 py-6">
          <div><FieldLabel required help="Indica todos los materiales consumidos para fabricar una unidad del producto.">Materiales por unidad</FieldLabel><div className="mt-3 space-y-3">{rows.map((row, index) => {
            const selected = materials.find((material) => material.id === row.materialId);
            return <div key={index} className="grid gap-3 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-[1fr_180px_auto] sm:items-end"><label><span className="text-xs font-semibold text-muted">Material (obligatorio)</span><select name="materialId" required value={row.materialId} onChange={(event)=>setRows(current=>current.map((item,itemIndex)=>itemIndex===index?{...item,materialId:event.target.value}:item))} className={fieldClass}><option value="" disabled>Selecciona un material</option>{materials.map(material=><option key={material.id} value={material.id}>{material.name}</option>)}</select></label><label><span className="text-xs font-semibold text-muted">Cantidad ({selected ? unitLabels[selected.unit] : "unidad"}) (obligatoria)</span><input name="materialQuantity" type="number" inputMode="decimal" min="0.001" step="0.001" required value={row.quantity} onChange={(event)=>setRows(current=>current.map((item,itemIndex)=>itemIndex===index?{...item,quantity:event.target.value === "" ? "" : Number(event.target.value)}:item))} className={fieldClass}/></label><button type="button" disabled={rows.length===1} onClick={()=>setRows(current=>current.filter((_,itemIndex)=>itemIndex!==index))} className="h-11 rounded-lg border border-line px-3 text-xs font-semibold text-red-600 disabled:opacity-30">Quitar</button></div>;
          })}</div><button type="button" onClick={()=>setRows(current=>[...current,{materialId:materials[0]?.id??"",quantity:""}])} className="mt-3 text-sm font-semibold text-brand-700">+ Agregar otro material</button></div>
          <div className="grid gap-5 md:grid-cols-3 md:gap-y-0">
            <label className="md:row-span-3 md:grid md:grid-rows-subgrid"><FieldLabel required help="Equipo usado para calcular máquina, energía y capacidad.">Impresora de referencia</FieldLabel><select name="printerId" required value={printerId} onChange={(event)=>setPrinterId(event.target.value)} className={fieldClass}><option value="" disabled>Selecciona una impresora</option>{printers.map(printer=><option key={printer.id} value={printer.id}>{printer.name}</option>)}</select></label>
            <MachineTimeField minutes={String(machineMinutes)} unit={machineTimeUnit} onChange={(minutes, unit) => { setMachineMinutes(minutes === "" ? "" : Number(minutes)); setMachineTimeUnit(unit); }} className={fieldClass} containerClassName="md:row-span-3 md:grid md:grid-rows-subgrid" />
            <label className="md:row-span-3 md:grid md:grid-rows-subgrid"><FieldLabel required help="Preparación, soportes, acabados y empaque. Usa 0 si no aplica.">Trabajo manual (minutos)</FieldLabel><input name="laborMinutes" type="number" inputMode="numeric" min="0" step="1" required value={laborMinutes} onChange={(event)=>setLaborMinutes(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          </div>
        </div>
      </ProductSection>

      <ProductSection id="precio-producto" step={3} title="Costos y precio" captured={!guide.sections[2].missing.length}>
        <div className="grid gap-5 px-6 py-6 md:grid-cols-2 xl:grid-cols-4">
          <label><FieldLabel required help="Empaque, accesorios y acabados por unidad. Usa 0 si no aplica.">Costos adicionales ({business.currencyCode})</FieldLabel><input name="additionalCost" type="number" inputMode="decimal" min="0" step="0.01" required value={additionalCost} onChange={(event)=>setAdditionalCost(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel required help="Reserva para impresiones fallidas y reintentos. Usa 0 si no aplica.">Reserva por fallos (%)</FieldLabel><input name="failureRatePercent" type="number" inputMode="decimal" min="0" max="99.99" step="0.01" required value={failureRate} onChange={(event)=>setFailureRate(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel required help="Porcentaje del marketplace, vendedor o procesador. Usa 0 si no aplica.">Comisión de venta (%)</FieldLabel><input name="commissionPercent" type="number" inputMode="decimal" min="0" max="99.99" step="0.01" required value={commission} onChange={(event)=>setCommission(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel required help="Utilidad deseada como porcentaje del precio final.">Margen objetivo (%)</FieldLabel><input name="marginPercent" type="number" inputMode="decimal" min="0" max="99.99" step="0.01" required value={margin} onChange={(event)=>setMargin(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
        </div>
        <div className="border-t border-line bg-brand-50/50 px-6 py-6">
          <h3 className="font-semibold text-ink">Vista previa del precio sugerido por unidad</h3>
          <ManualPriceField value={manualPrice} onChange={setManualPrice} currency={business.currencyCode} className={fieldClass} disabled={pending} />
          {displayPreview ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><p className="text-sm text-muted">Material <strong className="block text-ink">{money(displayPreview.materialCostCents)}</strong></p><p className="text-sm text-muted">Máquina y energía <strong className="block text-ink">{money(displayPreview.machineCostCents+displayPreview.electricityCostCents)}</strong></p><p className="text-sm text-muted">Trabajo y adicionales <strong className="block text-ink">{money(displayPreview.laborCostCents+displayPreview.additionalCostCents)}</strong></p><p className="text-sm text-muted">Precio sugerido desde <strong className="block text-xl text-brand-800">{money(displayPreview.suggestedPriceCents)}</strong></p></div> : <p className="mt-3 text-sm text-muted">{guide.priceHelp}</p>}
        </div>
      </ProductSection>

      <div aria-live="polite" className="min-h-6">{pending && uploadProgress ? <p role="status" className="text-sm font-medium text-brand-700">{uploadProgress}</p> : state.message ? <p role={state.status === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm font-medium ${state.status==="success"?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{state.message}</p> : null}</div>
      <div className="product-save-bar sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-1 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur-xl lg:bottom-4">
        <div className="mb-2 flex items-baseline justify-between gap-3 text-sm"><span className="text-muted">Precio público desde{manualPrice ? " (manual)" : ""}</span><strong className="text-lg text-brand-800">{publicPriceCents !== null ? money(publicPriceCents) : manualPrice ? "Revisa el precio manual" : "$0.00"}</strong></div>
        <p id={saveHelpId} className="mb-3 text-xs leading-5 text-muted">{saveHelp} {guide.next && <a href={`#${guide.next.id}`} onClick={() => revealSection(guide.next!.id)} className="inline-flex min-h-11 items-center font-semibold text-brand-800 underline underline-offset-4">Ir a {guide.next.label.toLowerCase()}</a>}{!guide.next && !information.publicDescription.trim() && <a href="#informacion-producto" onClick={() => revealSection("informacion-producto")} className="inline-flex min-h-11 items-center font-semibold text-brand-800 underline underline-offset-4">Agregar descripción pública</a>}</p>
        <div className="grid grid-cols-2 gap-2"><button type="submit" name="intent" value="draft" aria-describedby={saveHelpId} disabled={pending||!hasProductionInputs} className="min-h-12 rounded-xl border border-line bg-surface px-3 py-3 text-sm font-bold text-brand-800 disabled:opacity-50">{pending?"Guardando…":"Guardar borrador"}</button><button type="submit" name="intent" value="publish" aria-describedby={saveHelpId} disabled={pending||!preview||!hasProductionInputs} className="min-h-12 rounded-xl bg-brand-950 px-3 py-3 text-sm font-bold text-white disabled:opacity-50">{pending?"Publicando…":"Guardar y publicar"}</button></div>
      </div>
    </form>
  );
}

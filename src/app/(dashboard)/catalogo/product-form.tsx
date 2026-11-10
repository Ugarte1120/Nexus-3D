"use client";

import { ImagePlus } from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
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
import { MAX_PRODUCT_IMAGES, MAX_PRODUCT_IMAGE_BYTES, PRODUCT_IMAGE_STAGING_BUCKET } from "@/domain/catalog/image-upload";
import { submitProductWithImages, type ProductImageBatch } from "@/lib/catalog/product-submission";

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
  existingImageCount?: number;
};

const initialState: ProductFormState = {};
const fieldClass =
  "mt-2 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";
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
}: {
  children: React.ReactNode;
  help?: string;
}) {
  return (
    <span className="block text-sm font-semibold text-ink">
      {children}
      {help ? <span className="mt-1 block text-xs font-normal leading-5 text-muted">{help}</span> : null}
    </span>
  );
}

export function ProductForm({ business, initialValues, materials, printers, existingImageCount = 0 }: ProductFormProps) {
  const hasProductionInputs = materials.length > 0 && printers.length > 0;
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

  return (
    <form action={formAction} className="space-y-6" onInvalidCapture={event => { const details = (event.target as HTMLElement).closest("details"); if (details) details.open = true; }}>
      <nav aria-label="Secciones del producto" className="flex gap-2 overflow-x-auto pb-1">{[["informacion-producto", "1. Producto"], ["fabricacion-producto", "2. Fabricación"], ["precio-producto", "3. Precio"]].map(([id, label]) => <a key={id} href={`#${id}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-brand-800">{label}</a>)}</nav>
      {state.productId || defaults.id ? <input type="hidden" name="productId" value={state.productId ?? defaults.id} /> : null}
      {!hasProductionInputs ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">
          Antes de crear productos registra al menos un material en Inventario y
          una impresora en Configuración.
        </div>
      ) : null}

      <section id="informacion-producto" className="surface-card scroll-mt-24 overflow-hidden">
        <div className="border-b border-line px-6 py-5"><p className="section-kicker">Paso 1</p><h2 className="section-title">Información que verá el cliente</h2></div>
        <div className="grid gap-5 px-6 py-6 md:grid-cols-2">
          <label><FieldLabel help="Un nombre corto y reconocible para el catálogo.">Nombre del producto</FieldLabel><input name="name" required maxLength={140} value={information.name} onChange={event => setInformation(current => ({ ...current, name: event.target.value }))} className={fieldClass} /></label>
          <label><FieldLabel help="Ayuda a los clientes a filtrar productos similares.">Categoría</FieldLabel><input name="category" required maxLength={80} value={information.category} onChange={event => setInformation(current => ({ ...current, category: event.target.value }))} placeholder="Ej. Decoración, refacciones, figuras" className={fieldClass} /></label>
          <label className="md:col-span-2"><FieldLabel help="Texto comercial visible en la ficha pública. Explica tamaño, uso, acabado y opciones de personalización.">Descripción pública</FieldLabel><textarea name="publicDescription" maxLength={3000} value={information.publicDescription} onChange={event => setInformation(current => ({ ...current, publicDescription: event.target.value }))} className={textAreaClass} /></label>
          <details className="rounded-xl border border-line p-4 md:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-brand-800">Notas internas (opcional)</summary><label className="mt-3 block"><FieldLabel help="Los clientes no verán este contenido.">Indicaciones de fabricación</FieldLabel><textarea name="description" maxLength={1000} value={information.description} onChange={event => setInformation(current => ({ ...current, description: event.target.value }))} className={textAreaClass} /></label></details>
          <label className="md:col-span-2">
            <FieldLabel help="Puedes subir hasta cinco archivos JPG, PNG o WebP de máximo 5 MB cada uno.">
              Fotografías del producto
            </FieldLabel>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={pending}
              onChange={(event) => {
                const selectedFiles = Array.from(event.currentTarget.files ?? []);
                const availableSlots = Math.max(0, MAX_PRODUCT_IMAGES - currentImageCount);
                if (selectedFiles.length > availableSlots) {
                  event.currentTarget.value = "";
                  setImageFiles([]);
                  batch.current = { files: [] };
                  setImageError(`Puedes seleccionar hasta ${availableSlots} ${availableSlots === 1 ? "imagen adicional" : "imágenes adicionales"}.`);
                  return;
                }
                const hasInvalidFile = selectedFiles.some(
                  (file) =>
                    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                    file.size <= 0 || file.size > MAX_PRODUCT_IMAGE_BYTES,
                );
                if (hasInvalidFile) {
                  event.currentTarget.value = "";
                  setImageFiles([]);
                  batch.current = { files: [] };
                  setImageError("Las imágenes deben ser JPG, PNG o WebP y pesar máximo 5 MB.");
                  return;
                }
                setImageError("");
                setImageFiles(selectedFiles);
                batch.current = { files: selectedFiles };
              }}
              className="peer sr-only"
            />
            <span className="group mt-2 flex min-h-24 cursor-pointer items-center gap-4 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-4 py-4 transition hover:border-brand-500 hover:bg-brand-50 peer-focus-visible:border-brand-500 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-brand-700 shadow-sm ring-1 ring-brand-100">
                <ImagePlus aria-hidden="true" className="size-5" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">
                  {imageFiles.length
                    ? `${imageFiles.length} ${imageFiles.length === 1 ? "archivo seleccionado" : "archivos seleccionados"}`
                    : "Selecciona las imágenes del producto"}
                </span>
                <span aria-live="polite" className="mt-1 block truncate text-xs text-muted">
                  {imageFiles.length
                    ? imageFiles.map((file) => file.name).join(", ")
                    : "Se conservará la calidad original de cada archivo."}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-lg bg-brand-950 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition group-hover:bg-brand-900 sm:inline-flex">
                Examinar
              </span>
            </span>
            {imageError ? <span role="alert" className="mt-2 block text-xs font-medium text-red-600">{imageError}</span> : null}
            {imagePreviews.length ? (
              <span className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {imagePreviews.map(({ file, url }) => (
                  <span key={`${file.name}-${file.lastModified}`} className="min-w-0">
                    <span className="relative block aspect-square overflow-hidden rounded-xl border border-line bg-brand-50">
                      <Image src={url} alt={`Vista previa de ${file.name}`} fill unoptimized sizes="160px" className="object-cover" />
                    </span>
                    <span className="mt-1.5 block truncate text-xs text-muted">{file.name}</span>
                  </span>
                ))}
              </span>
            ) : null}
          </label>
        </div>
      </section>

      <section id="fabricacion-producto" className="surface-card scroll-mt-24 overflow-hidden">
        <div className="border-b border-line px-6 py-5"><p className="section-kicker">Paso 2</p><h2 className="section-title">Plano de fabricación</h2></div>
        <div className="space-y-5 px-6 py-6">
          <div><FieldLabel help="Indica todos los materiales consumidos para fabricar una unidad del producto.">Materiales por unidad</FieldLabel><div className="mt-3 space-y-3">{rows.map((row, index) => {
            const selected = materials.find((material) => material.id === row.materialId);
            return <div key={index} className="grid gap-3 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-[1fr_180px_auto] sm:items-end"><label><span className="text-xs font-semibold text-muted">Material</span><select name="materialId" required value={row.materialId} onChange={(event)=>setRows(current=>current.map((item,itemIndex)=>itemIndex===index?{...item,materialId:event.target.value}:item))} className={fieldClass}>{materials.map(material=><option key={material.id} value={material.id}>{material.name}</option>)}</select></label><label><span className="text-xs font-semibold text-muted">Cantidad ({selected ? unitLabels[selected.unit] : "unidad"})</span><input name="materialQuantity" type="number" min="0.001" step="0.001" required value={row.quantity} onChange={(event)=>setRows(current=>current.map((item,itemIndex)=>itemIndex===index?{...item,quantity:event.target.value === "" ? "" : Number(event.target.value)}:item))} className={fieldClass}/></label><button type="button" disabled={rows.length===1} onClick={()=>setRows(current=>current.filter((_,itemIndex)=>itemIndex!==index))} className="h-11 rounded-lg border border-line px-3 text-xs font-semibold text-red-600 disabled:opacity-30">Quitar</button></div>;
          })}</div><button type="button" onClick={()=>setRows(current=>[...current,{materialId:materials[0]?.id??"",quantity:""}])} className="mt-3 text-sm font-semibold text-brand-700">+ Agregar otro material</button></div>
          <div className="grid gap-5 md:grid-cols-3">
            <label><FieldLabel help="Equipo usado para calcular máquina, energía y capacidad.">Impresora de referencia</FieldLabel><select name="printerId" required value={printerId} onChange={(event)=>setPrinterId(event.target.value)} className={fieldClass}>{printers.map(printer=><option key={printer.id} value={printer.id}>{printer.name}</option>)}</select></label>
            <label><FieldLabel help="Tiempo estimado que la impresora permanecerá ocupada.">Tiempo de impresión (minutos)</FieldLabel><input name="machineMinutes" type="number" min="0" step="1" required value={machineMinutes} onChange={(event)=>setMachineMinutes(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
            <label><FieldLabel help="Preparación, retiro de soportes, lijado, pintura y empaque.">Trabajo manual (minutos)</FieldLabel><input name="laborMinutes" type="number" min="0" step="1" required value={laborMinutes} onChange={(event)=>setLaborMinutes(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          </div>
        </div>
      </section>

      <section id="precio-producto" className="surface-card scroll-mt-24 overflow-hidden">
        <div className="border-b border-line px-6 py-5"><p className="section-kicker">Paso 3</p><h2 className="section-title">Costos, riesgo y utilidad</h2></div>
        <div className="grid gap-5 px-6 py-6 md:grid-cols-2 xl:grid-cols-4">
          <label><FieldLabel help="Empaque, accesorios, acabados u otros costos por unidad.">Costos adicionales ({business.currencyCode})</FieldLabel><input name="additionalCost" type="number" min="0" step="0.01" required value={additionalCost} onChange={(event)=>setAdditionalCost(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel help="Reserva para cubrir impresiones fallidas y reintentos.">Reserva por fallos (%)</FieldLabel><input name="failureRatePercent" type="number" min="0" max="99" step="0.01" required value={failureRate} onChange={(event)=>setFailureRate(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel help="Porcentaje cobrado por marketplace, vendedor o procesador.">Comisión de venta (%)</FieldLabel><input name="commissionPercent" type="number" min="0" max="99" step="0.01" required value={commission} onChange={(event)=>setCommission(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
          <label><FieldLabel help="Utilidad deseada como porcentaje del precio final.">Margen objetivo (%)</FieldLabel><input name="marginPercent" type="number" min="0" max="99" step="0.01" required value={margin} onChange={(event)=>setMargin(event.target.value === "" ? "" : Number(event.target.value))} className={fieldClass}/></label>
        </div>
        <div className="border-t border-line bg-brand-50/50 px-6 py-6">
          <h3 className="font-semibold text-ink">Vista previa del precio por unidad</h3>
          {preview ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><p className="text-sm text-muted">Material <strong className="block text-ink">{money(preview.materialCostCents)}</strong></p><p className="text-sm text-muted">Máquina y energía <strong className="block text-ink">{money(preview.machineCostCents+preview.electricityCostCents)}</strong></p><p className="text-sm text-muted">Trabajo y adicionales <strong className="block text-ink">{money(preview.laborCostCents+preview.additionalCostCents)}</strong></p><p className="text-sm text-muted">Precio público desde <strong className="block text-xl text-brand-800">{money(preview.suggestedPriceCents)}</strong></p></div> : <p className="mt-3 text-sm text-red-600">Revisa que la suma de comisión y margen sea menor a 100%.</p>}
        </div>
      </section>

      <div aria-live="polite" className="min-h-6">{pending && uploadProgress ? <p className="text-sm font-medium text-brand-700">{uploadProgress}</p> : state.message ? <p className={`rounded-xl px-4 py-3 text-sm font-medium ${state.status==="success"?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{state.message}</p> : null}</div>
      <div className="product-save-bar sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 -mx-1 rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur-xl lg:bottom-4"><div className="mb-3 flex items-baseline justify-between gap-3 text-sm"><span className="text-muted">Precio público desde</span><strong className="text-lg text-brand-800">{preview ? money(preview.suggestedPriceCents) : "Revisa los datos"}</strong></div><div className="grid grid-cols-2 gap-2"><button type="submit" name="intent" value="draft" disabled={pending||!hasProductionInputs} className="min-h-12 rounded-xl border border-line bg-surface px-3 py-3 text-sm font-bold text-brand-800 disabled:opacity-50">{pending?"Guardando…":"Guardar borrador"}</button><button type="submit" name="intent" value="publish" disabled={pending||!preview||!hasProductionInputs} className="min-h-12 rounded-xl bg-brand-950 px-3 py-3 text-sm font-bold text-white disabled:opacity-50">{pending?"Publicando…":"Guardar y publicar"}</button></div></div>
    </form>
  );
}

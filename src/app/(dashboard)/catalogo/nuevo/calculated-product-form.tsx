"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { calculatorProductValues, parseCalculatorDraft } from "@/domain/pricing/calculator-draft";
import { ProductForm, type ProductFormInitialValues } from "../product-form";

export function CalculatedProductForm({ storageKey, ...props }: ComponentProps<typeof ProductForm> & { storageKey: string }) {
  const initialProps = useRef(props);
  const [loaded, setLoaded] = useState(false);
  const [values, setValues] = useState<ProductFormInitialValues | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = sessionStorage.getItem(`${storageKey}:product`);
        const input = raw ? parseCalculatorDraft(raw, initialProps.current) : null;
        setValues(input ? calculatorProductValues(input, initialProps.current) ?? undefined : undefined);
      } catch { /* A blocked browser store must not prevent creating a blank product. */ }
      setLoaded(true);
    });
    return () => { cancelled = true; };
  }, [storageKey]);
  if (!loaded) return <p role="status" className="surface-card p-5 text-sm text-muted">Recuperando los datos de la calculadora…</p>;
  return <>
    <div role="status" className="rounded-xl border border-line bg-brand-50 p-4 text-sm text-brand-800">{values ? "Cálculo importado. Revisa el precio con los costos actuales y completa el nombre, la categoría y la descripción antes de guardar o publicar." : <>No se pudo importar el cálculo. Puedes completar un producto nuevo o <Link href="/calculadora" className="font-semibold underline">volver a la calculadora</Link>.</>}</div>
    <ProductForm {...props} initialValues={values} />
  </>;
}

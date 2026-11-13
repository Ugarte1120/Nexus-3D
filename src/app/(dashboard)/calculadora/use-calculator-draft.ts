"use client";

import { useEffect, useRef, useState } from "react";
import { defaultCalculatorInput, parseCalculatorDraft, serializeCalculatorDraft } from "@/domain/pricing/calculator-draft";
import type { CalculatorData, EstimateInput } from "@/domain/pricing/estimate";

export function useCalculatorDraft(data: CalculatorData, storageKey: string) {
  const initialData = useRef(data);
  const [input, setInput] = useState(() => defaultCalculatorInput(data));
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("Recuperando el último cálculo…");
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(storageKey);
        const saved = raw ? parseCalculatorDraft(raw, initialData.current) : null;
        if (saved) setInput(saved);
        setNotice(raw ? saved ? "Último cálculo recuperado. Los precios se recalculan con los costos actuales." : "No se pudo recuperar el cálculo: sus datos o materiales cambiaron. Inicia uno nuevo." : "Tu cálculo se conserva automáticamente en este navegador, para esta cuenta.");
      } catch { setNotice("El navegador no permite guardar el cálculo. Si sales, puedes perder los datos."); }
      setReady(true);
    });
    return () => { cancelled = true; };
  }, [storageKey]);

  function update(next: EstimateInput) {
    setInput(next);
    try {
      localStorage.setItem(storageKey, serializeCalculatorDraft(next, data));
      setNotice("Cálculo guardado en este navegador. Puedes salir y retomarlo después.");
    } catch { setNotice("No se pudo guardar el cálculo en este navegador. No salgas si necesitas conservarlo."); }
  }

  function clear() {
    setInput(defaultCalculatorInput(data));
    try {
      localStorage.removeItem(storageKey);
      sessionStorage.removeItem(`${storageKey}:product`);
      setNotice("Cálculo limpiado. El borrador guardado se eliminó.");
    } catch { setNotice("Se limpió la pantalla, pero no se pudo eliminar el borrador del navegador."); }
  }
  return { input, update, clear, ready, notice };
}

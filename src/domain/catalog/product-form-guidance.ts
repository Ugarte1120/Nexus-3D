type NumericValue = number | "";
type GuideInput = {
  name: string; category: string; categoryNames: string[];
  rows: { materialId: string; quantity: NumericValue }[]; materialIds: string[];
  printerId: string; printerIds: string[]; machineMinutes: NumericValue; laborMinutes: NumericValue;
  additionalCost: NumericValue; failureRate: NumericValue; commission: NumericValue; margin: NumericValue;
};

// Presentation guidance only. Native form validation and the server remain
// authoritative for saving and publishing.
export function productFormGuidance(input: GuideInput) {
  const nonnegative = (value: NumericValue) => value !== "" && Number.isFinite(value) && value >= 0;
  const minutes = (value: NumericValue) => nonnegative(value) && Number.isInteger(value);
  const percent = (value: NumericValue) => nonnegative(value) && Number(value) <= 99.99;
  const information: string[] = [];
  if (!input.name.trim()) information.push("Nombre del producto");
  if (!input.categoryNames.includes(input.category)) information.push("Categoría");
  const fabrication: string[] = [];
  if (!input.rows.length || input.rows.some(row => !input.materialIds.includes(row.materialId) || !Number.isFinite(row.quantity) || Number(row.quantity) < 0.001)) fabrication.push("Materiales y cantidades por unidad");
  if (new Set(input.rows.map(row => row.materialId)).size !== input.rows.length) fabrication.push("Usa una sola fila por material");
  if (!input.printerIds.includes(input.printerId)) fabrication.push("Impresora de referencia");
  if (!minutes(input.machineMinutes)) fabrication.push("Tiempo de impresión");
  if (!minutes(input.laborMinutes)) fabrication.push("Trabajo manual");
  const price: string[] = [];
  if (!nonnegative(input.additionalCost)) price.push("Costos adicionales");
  if (!percent(input.failureRate)) price.push("Reserva por fallos");
  if (!percent(input.commission)) price.push("Comisión de venta");
  if (!percent(input.margin)) price.push("Margen objetivo");
  const incompatiblePercentages = percent(input.commission) && percent(input.margin) && Math.round(Number(input.commission) * 100) + Math.round(Number(input.margin) * 100) >= 10_000;
  if (incompatiblePercentages) price.push("La suma de comisión y margen debe ser menor a 100%");
  const sections = [
    { id: "informacion-producto", label: "Producto", missing: information },
    { id: "fabricacion-producto", label: "Fabricación", missing: fabrication },
    { id: "precio-producto", label: "Precio", missing: price },
  ];
  return {
    sections,
    next: sections.find(section => section.missing.length),
    captured: sections.filter(section => !section.missing.length).length,
    priceReady: !fabrication.length && !price.length,
    priceHelp: fabrication.length ? "Completa los materiales, la impresora y los tiempos para ver el precio."
      : incompatiblePercentages ? "La suma de comisión y margen debe ser menor a 100%."
        : price.length ? "Completa los costos y porcentajes. Puedes indicar 0 cuando no apliquen."
          : "Revisa los costos y porcentajes del producto y la configuración del negocio.",
  };
}

export const MAX_REQUEST_ITEMS = 30;
export const MAX_REQUEST_QUANTITY = 1000000;

export type RequestItemInput = { productId: string; quantity: number; message: string | null };

export function parseRequestItems(value: unknown): RequestItemInput[] {
  if (!Array.isArray(value) || !value.length || value.length > MAX_REQUEST_ITEMS) {
    throw new Error("Selecciona entre 1 y 30 productos para tu cotización.");
  }
  const seen = new Set<string>();
  return value.map(item => {
    if (!item || typeof item !== "object" || typeof item.productId !== "string" || !item.productId.trim() || item.productId.length > 80 || seen.has(item.productId)) {
      throw new Error("La lista contiene productos inválidos o repetidos.");
    }
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_REQUEST_QUANTITY) {
      throw new Error("La cantidad debe ser un entero entre 1 y 1 000 000.");
    }
    if (item.message != null && (typeof item.message !== "string" || item.message.length > 2000)) {
      throw new Error("Las indicaciones de cada producto deben tener como máximo 2000 caracteres.");
    }
    seen.add(item.productId);
    return { productId: item.productId, quantity: item.quantity, message: item.message?.trim() || null };
  });
}

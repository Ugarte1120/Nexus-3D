export function formatMoney(value: number | string, currency = "MXN") {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency,
  }).format(Number(value));
}

export function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}

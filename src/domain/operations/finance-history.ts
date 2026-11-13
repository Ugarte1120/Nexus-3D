export type FinanceSearch = Record<string, string | string[] | undefined>;
export const historyPageSize = 20;

function calendarDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Find the first instant in (or after) a local calendar day, including DST
// transitions and days whose local midnight does not exist.
function dayBoundary(day: string, timezone: string, after = false) {
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" });
  const center = new Date(`${day}T00:00:00Z`).getTime();
  const target = Number(day.replaceAll("-", ""));
  let low = center - 48 * 3_600_000;
  let high = center + 48 * 3_600_000;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const parts = formatter.formatToParts(new Date(middle));
    const part = (type: string) => parts.find(item => item.type === type)!.value;
    const local = Number(part("year")) * 10_000 + Number(part("month")) * 100 + Number(part("day"));
    if (after ? local <= target : local < target) low = middle + 1;
    else high = middle;
  }
  return new Date(low);
}

export function financeFilters(search: FinanceSearch, timezone: string) {
  const single = (key: string) => typeof search[key] === "string" ? search[key] as string : "";
  const from = single("from");
  const to = single("to");
  const error = (Array.isArray(search.from) || Array.isArray(search.to) || (from && !calendarDate(from)) || (to && !calendarDate(to)))
    ? "Introduce fechas válidas para consultar el historial."
    : from && to && from > to ? "La fecha inicial no puede ser posterior a la final." : undefined;
  const page = (key: string) => {
    const value = single(key);
    const number = Number(value);
    return /^\d+$/.test(value) && Number.isSafeInteger(number) && number > 0 ? number : 1;
  };
  return {
    from, to, error, paymentsPage: page("paymentsPage"), expensesPage: page("expensesPage"),
    dates: !error && (from || to) ? { ...(from ? { gte: dayBoundary(from, timezone) } : {}), ...(to ? { lt: dayBoundary(to, timezone, true) } : {}) } : undefined,
  };
}

export function historyHref(filters: Pick<ReturnType<typeof financeFilters>, "from" | "to">, paymentsPage: number, expensesPage: number, anchor: string) {
  const query = new URLSearchParams();
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  query.set("paymentsPage", String(paymentsPage));
  query.set("expensesPage", String(expensesPage));
  return `/finanzas?${query}#${anchor}`;
}

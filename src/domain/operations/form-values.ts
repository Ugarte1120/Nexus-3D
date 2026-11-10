export function formText(formData: FormData, name: string, maxLength = 240) {
  const value = formData.get(name);
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${name} is required`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new Error(`${name} is too long`);
  return normalized;
}

export function optionalFormText(
  formData: FormData,
  name: string,
  maxLength = 500,
) {
  const value = formData.get(name);
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new Error(`${name} is too long`);
  return normalized;
}

export function formNumber(
  formData: FormData,
  name: string,
  options: {
    decimalPlaces?: number;
    integer?: boolean;
    positive?: boolean;
  } = {},
) {
  const raw = formData.get(name);
  const normalized = typeof raw === "string" ? raw.trim() : "";
  const value = normalized ? Number(normalized) : Number.NaN;
  if (!Number.isFinite(value)) throw new Error(`${name} must be numeric`);
  if (options.decimalPlaces !== undefined) {
    const decimal = /^[+-]?\d+(?:\.(\d+))?$/.exec(normalized);
    if (!decimal || (decimal[1]?.length ?? 0) > options.decimalPlaces) {
      throw new Error(
        `${name} must have at most ${options.decimalPlaces} decimal places`,
      );
    }
  }
  if (options.integer && !Number.isSafeInteger(value)) {
    throw new Error(`${name} must be an integer`);
  }
  if (options.positive ? value <= 0 : value < 0) {
    throw new Error(`${name} is outside its allowed range`);
  }
  return value;
}

export function formId(formData: FormData, name: string) {
  return formText(formData, name, 80);
}

export function optionalFormId(formData: FormData, name: string) {
  return optionalFormText(formData, name, 80);
}

export function formUuid(formData: FormData, name: string) {
  const value = formId(formData, name);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error(`${name} must be a UUID`);
  }
  return value.toLowerCase();
}

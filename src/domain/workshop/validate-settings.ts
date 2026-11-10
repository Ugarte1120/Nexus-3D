export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; message: string };

export function requiredText(
  value: FormDataEntryValue | null,
  label: string,
  maxLength: number,
): ValidationResult<string> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { success: false, message: `${label} es obligatorio.` };
  }

  const normalized = value.trim();
  if (normalized.length > maxLength) {
    return {
      success: false,
      message: `${label} no puede superar ${maxLength} caracteres.`,
    };
  }

  return { success: true, data: normalized };
}

export function optionalText(
  value: FormDataEntryValue | null,
  label: string,
  maxLength: number,
): ValidationResult<string | null> {
  if (value === null || value === "") {
    return { success: true, data: null };
  }

  if (typeof value !== "string") {
    return { success: false, message: `${label} no es válido.` };
  }

  const normalized = value.trim();
  if (normalized.length === 0) {
    return { success: true, data: null };
  }

  if (normalized.length > maxLength) {
    return {
      success: false,
      message: `${label} no puede superar ${maxLength} caracteres.`,
    };
  }

  return { success: true, data: normalized };
}

export function nonNegativeDecimal(
  value: FormDataEntryValue | null,
  label: string,
): ValidationResult<string> {
  if (typeof value !== "string" || value.trim() === "") {
    return { success: false, message: `${label} es obligatorio.` };
  }

  const normalized = value.trim();
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { success: false, message: `${label} debe ser cero o mayor.` };
  }

  return { success: true, data: normalized };
}

export function optionalNonNegativeDecimal(
  value: FormDataEntryValue | null,
  label: string,
): ValidationResult<string | null> {
  if (value === null || value === "") {
    return { success: true, data: null };
  }

  if (typeof value !== "string" || value.trim() === "") {
    return { success: true, data: null };
  }

  const normalized = value.trim();
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { success: false, message: `${label} debe ser cero o mayor.` };
  }

  return { success: true, data: normalized };
}

export function optionalPositiveInteger(
  value: FormDataEntryValue | null,
  label: string,
): ValidationResult<number | null> {
  if (value === null || value === "") {
    return { success: true, data: null };
  }

  if (typeof value !== "string" || value.trim() === "") {
    return { success: true, data: null };
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { success: false, message: `${label} debe ser un entero positivo.` };
  }

  return { success: true, data: parsed };
}

export function marginBasisPoints(
  value: FormDataEntryValue | null,
): ValidationResult<number> {
  if (typeof value !== "string" || value.trim() === "") {
    return { success: false, message: "El margen objetivo es obligatorio." };
  }

  const percentage = Number(value);
  if (!Number.isFinite(percentage) || percentage < 0 || percentage >= 100) {
    return {
      success: false,
      message: "El margen objetivo debe estar entre 0 y menos de 100%.",
    };
  }

  return { success: true, data: Math.round(percentage * 100) };
}

/** Small input helpers shared by the forms */

export const isValidEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

/** The API asks for at least two words (first and last name) */
export const isValidFullName = (value: string) =>
  value.trim().split(/\s+/).filter(Boolean).length >= 2;

/**
 * The API stores Nigerian numbers as 10 digits without the 0 or +234
 * (for example "8012345678"). This accepts 0801 234 5678, +234 801 234 5678, etc.
 */
export const normalizePhone = (input: string | number | null | undefined) => {
  // the API can send the phone as a number (e.g. 8162657693), so always convert first
  const digits = String(input ?? "").replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length >= 13) return digits.slice(3);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
};

export const isValidPhone = (value: string | number | null | undefined) =>
  /^\d{10}$/.test(normalizePhone(value));

/** 8012345678 -> "+234 801 234 5678" */
export const formatPhoneDisplay = (
  phone: string | number | null | undefined,
) => {
  const p = normalizePhone(phone);
  return /^\d{10}$/.test(p)
    ? `+234 ${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}`
    : String(phone ?? "");
};

/** Login accepts an email or a phone number: tidy the phone case, leave emails alone */
export const normalizeIdentifier = (input: string) => {
  const value = input.trim();
  if (value.includes("@")) return value.toLowerCase();
  return /^\+?[\d\s-]+$/.test(value) ? normalizePhone(value) : value;
};

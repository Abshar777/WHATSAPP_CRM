// Tiny, dependency-free client-side validators. Each returns an error string or null.

export type Validator = (value: string) => string | null;

export const required =
  (label = 'This field'): Validator =>
  (v) =>
    v && v.trim().length > 0 ? null : `${label} is required`;

export const email: Validator = (v) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : 'Enter a valid email address';

export const minLength =
  (n: number, label = 'This field'): Validator =>
  (v) =>
    v.length >= n ? null : `${label} must be at least ${n} characters`;

export const maxLength =
  (n: number, label = 'This field'): Validator =>
  (v) =>
    v.length <= n ? null : `${label} must be ${n} characters or fewer`;

export const url: Validator = (v) => {
  if (!v.trim()) return null; // optional; pair with required() if mandatory
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? null : 'Enter a valid URL';
  } catch {
    return 'Enter a valid URL (https://…)';
  }
};

export const phone: Validator = (v) =>
  /^\+?\d{7,15}$/.test(v.replace(/[\s-]/g, '')) ? null : 'Enter a valid phone number';

/** Run validators in order; return the first error, or null if all pass. */
export function runValidators(value: string, validators: Validator[]): string | null {
  for (const validate of validators) {
    const err = validate(value);
    if (err) return err;
  }
  return null;
}

/** Validate a whole form against a rules map. Returns { field: error|null } and a valid flag. */
export function validateForm<T extends Record<string, string>>(
  values: T,
  rules: Partial<Record<keyof T, Validator[]>>,
): { errors: Partial<Record<keyof T, string | null>>; valid: boolean } {
  const errors: Partial<Record<keyof T, string | null>> = {};
  let valid = true;
  for (const key in rules) {
    const err = runValidators(values[key] ?? '', rules[key] ?? []);
    errors[key] = err;
    if (err) valid = false;
  }
  return { errors, valid };
}

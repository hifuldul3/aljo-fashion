export function isStrongPassword(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) {
    return false;
  }

  return /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value);
}

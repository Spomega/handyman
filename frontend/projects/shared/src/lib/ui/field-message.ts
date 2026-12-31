import type { ValidationError } from '@angular/forms/signals';

let nextId = 0;

/** A unique id prefix for a field's input, help and error elements. */
export function fieldId(kind: string): string {
  nextId += 1;
  return `hm-${kind}-${nextId}`;
}

/**
 * The error a field shows. An explicit message from the screen (for example a server
 * response) wins; otherwise the first validation error, once the user has left the field
 * or tried to submit. Errors clear as soon as the value becomes valid again.
 */
export function shownError(
  explicit: string,
  errors: readonly ValidationError[],
  touched: boolean,
): string {
  if (explicit) return explicit;
  if (!touched) return '';
  return errors.find((e) => e.message)?.message ?? '';
}

/**
 * Moves focus to the first field marked invalid inside `root`. Call it after a failed
 * submit so keyboard and screen reader users land on the problem.
 *
 * @returns whether a field was found.
 */
export function focusFirstInvalid(root: HTMLElement): boolean {
  const field = root.querySelector<HTMLElement>('[aria-invalid="true"]');
  field?.focus();
  return field !== null;
}

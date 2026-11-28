/** Cognito groups. A user's group decides which mode of the app they see. */
export const ROLES = ['client', 'professional', 'admin'] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export const ROLE_VALUES = ["ADMIN", "SUPER_MANAGER", "MANAGER", "EMPLOYEE"] as const;

export type Role = (typeof ROLE_VALUES)[number];

export function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLE_VALUES as readonly string[]).includes(value);
}

// Mirrors backend/src/constants/roles.ts — kept in sync by hand since there's
// no shared package between backend/ and frontend/.
export const ROLE_VALUES = ["ADMIN", "SUPER_MANAGER", "MANAGER", "EMPLOYEE"] as const;

export type Role = (typeof ROLE_VALUES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  SUPER_MANAGER: "Super Manager",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

export function isValidRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLE_VALUES as readonly string[]).includes(value);
}

export const MANAGEMENT_ROLES: Role[] = ["ADMIN", "SUPER_MANAGER", "MANAGER"];

// Can manage employees/dependents (ADMIN, SUPER_MANAGER, MANAGER).
export function canManage(role: Role | null | undefined): boolean {
  return !!role && (MANAGEMENT_ROLES as string[]).includes(role);
}

// Can manage policies / org-level settings — MANAGER is read-only here.
export function canWrite(role: Role | null | undefined): boolean {
  return role === "ADMIN" || role === "SUPER_MANAGER";
}

import { Request, Response, NextFunction } from "express";
import { Role, ROLE_VALUES } from "../constants/roles";

/**
 * Role Authorization Middleware Factory
 *
 * Grants access only if the authenticated user's role is one of `allowed`.
 * Uses exact matching against the fixed 4-value role set (no prefix matching).
 *
 * Usage: app.post('/policies', authenticate, requireRole('ADMIN', 'SUPER_MANAGER'), handler)
 */
export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;

    if (!user) {
      return res.status(401).json({ error: "Unauthorized: No user found" });
    }

    const userRole = String(user.role || "").toUpperCase().trim() as Role;

    if (!allowed.includes(userRole)) {
      return res.status(403).json({
        error: "Access denied: insufficient role",
        userRole,
        allowed,
      });
    }

    next();
  };
}

// Employees + dependents CRUD
export const canManageEmployees = requireRole("ADMIN", "SUPER_MANAGER", "MANAGER");

// Policy CRUD (MANAGER is read-only on policies)
export const canManagePolicies = requireRole("ADMIN", "SUPER_MANAGER");

// User account / role management
export const isAdmin = requireRole("ADMIN");

/**
 * Plain boolean helper for routes that need owner-OR-management-role logic
 * inline (e.g. dependents: HR-tier roles can manage any dependent, but an
 * employee may only manage their own) and so can't be expressed as pure
 * middleware.
 */
export function canManage(role: unknown): boolean {
  const normalized = String(role || "").toUpperCase().trim();
  return (["ADMIN", "SUPER_MANAGER", "MANAGER"] as string[]).includes(normalized);
}

export { ROLE_VALUES };

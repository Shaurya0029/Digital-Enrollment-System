import express from "express";
import cors from "cors";
import { prisma } from "./prisma";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { authenticate } from "./middleware/auth.middleware";
import { canManageEmployees, canManagePolicies, isAdmin, canManage } from "./middleware/role.middleware";
import { isValidRole, ROLE_VALUES } from "./constants/roles";
import { isValidEnrollmentStatus } from "./constants/status";
import crypto from "crypto";
import { JWT_SECRET, IDEMFLOW_RECEIVER_URL, IDEMFLOW_WEBHOOK_SECRET, INTERNAL_SHARED_SECRET } from "./constants/env";

const app = express();
app.use(cors());
app.use(express.json());

// simple health
app.get("/health", (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 5000;

app.post("/auth/login", async (req, res) => {
  // Single unified login: role is derived entirely from the DB record,
  // never supplied by the client.
  const { emailOrId, password } = req.body;
  if (!emailOrId || !password) return res.status(400).json({ error: "Missing fields" });

  try {
    let user: any = await prisma.user.findUnique({ where: { email: String(emailOrId) } });

    if (!user) {
      // Fall back to looking up by employee id or externalId (e.g. an
      // employee logging in with their employee ID instead of email).
      const byId = Number(emailOrId);
      const emp = await prisma.employee.findFirst({
        where: {
          OR: [
            byId && Number.isFinite(byId) ? { id: byId } : undefined,
            { externalId: String(emailOrId) },
          ].filter(Boolean) as any[],
        },
        include: { user: true },
      });
      if (emp) user = emp.user;
    }

    if (!user) return res.status(404).json({ error: "User not found" });

    // password check (bcrypt or plain)
    if (user.password && user.password.startsWith("$2")) {
      const ok = await bcrypt.compare(password, user.password);
      if (!ok) return res.status(401).json({ error: "Invalid password" });
    } else {
      if (user.password !== password) return res.status(401).json({ error: "Invalid password" });
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: "8h" });
    return res.json({ token, role: user.role });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Login failed" });
  }
});

app.get("/policies", async (req, res) => {
  try {
    const policies = await prisma.policy.findMany({
      include: { _count: { select: { dependents: true, employees: true } } },
    });
    return res.json(policies);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch policies" });
  }
});

// create policy (ADMIN / SUPER_MANAGER only)
app.post("/policies", authenticate, canManagePolicies, async (req, res) => {
  const { policyNumber, name } = req.body;
  if (!policyNumber || !name) return res.status(400).json({ error: "Missing fields" });
  try {
    const p = await prisma.policy.create({ data: { policyNumber, name } });
    return res.json(p);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to create policy" });
  }
});

// get policy details (any authenticated role, including MANAGER, can view)
app.get("/policies/:id", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const policy = await prisma.policy.findUnique({
      where: { id },
      include: { dependents: true, employees: { include: { employee: { include: { user: true } } } } },
    });
    if (!policy) return res.status(404).json({ error: "Not found" });
    return res.json(policy);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch policy" });
  }
});

// update policy (ADMIN / SUPER_MANAGER only)
app.put("/policies/:id", authenticate, canManagePolicies, async (req, res) => {
  const id = Number(req.params.id);
  const { name, policyNumber } = req.body;
  try {
    const p = await prisma.policy.update({ where: { id }, data: { name: name ?? undefined, policyNumber: policyNumber ?? undefined } });
    return res.json(p);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to update policy" });
  }
});

// delete policy (ADMIN / SUPER_MANAGER only) — will set dependents.policyId to null due to onDelete behavior
app.delete("/policies/:id", authenticate, canManagePolicies, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await prisma.policy.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to delete policy" });
  }
});

// assign a policy directly to one or more employees (management roles).
// Management-initiated assignments are authoritative immediately — no
// approval workflow, unlike an employee's own dependent policy requests.
app.post("/policies/:id/assign", authenticate, canManageEmployees, async (req, res) => {
  const policyId = Number(req.params.id);
  const employeeIds: number[] = Array.isArray(req.body?.employeeIds)
    ? req.body.employeeIds.map(Number)
    : req.body?.employeeId
    ? [Number(req.body.employeeId)]
    : [];

  if (!policyId || employeeIds.length === 0) {
    return res.status(400).json({ error: "policyId and at least one employeeId are required" });
  }

  try {
    const policy = await prisma.policy.findUnique({ where: { id: policyId } });
    if (!policy) return res.status(404).json({ error: "Policy not found" });

    const assigned: number[] = [];
    const skipped: { employeeId: number; reason: string }[] = [];

    for (const employeeId of employeeIds) {
      try {
        await prisma.employeePolicy.create({ data: { employeeId, policyId } });
        assigned.push(employeeId);
      } catch (e: any) {
        // unique constraint (already assigned) or FK violation (bad employeeId)
        skipped.push({ employeeId, reason: e?.code === "P2002" ? "Already assigned" : "Employee not found" });
      }
    }

    return res.json({ assigned: assigned.length, assignedIds: assigned, skipped });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to assign policy" });
  }
});

// get current user and employee record
app.get("/me", authenticate, async (req, res) => {
  try {
    const user = (req as any).user;
    const dbUser = await prisma.user.findUnique({ where: { id: user.userId } });
    let emp = await prisma.employee.findUnique({ where: { userId: user.userId } }).catch(() => null);

    // If an employee record doesn't exist yet for this user, create it
    if (!emp && dbUser) {
      emp = await prisma.employee.create({ data: { userId: user.userId } }).catch(() => null);
    }

    return res.json({ user: dbUser, employee: emp });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch me" });
  }
});

// GET all employees (any authenticated role) — include depth varies:
// management roles (ADMIN/SUPER_MANAGER/MANAGER) get policy assignments too.
// Only rows whose underlying User has role EMPLOYEE are returned — otherwise
// Admin/Super Manager/Manager accounts (which also get an Employee record so
// /me works uniformly) would leak into every employee roster.
app.get("/employees", authenticate, async (req, res) => {
  try {
    const role = (req as any).user.role;
    const include = canManage(role)
      ? { user: true, dependents: true, policies: { include: { policy: true } } }
      : { user: true, dependents: true };
    const employees = await prisma.employee.findMany({ where: { user: { role: "EMPLOYEE" } }, include });
    return res.json(employees);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch employees" });
  }
});

// GET single employee (management roles only)
app.get("/employees/:id", authenticate, canManageEmployees, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const emp = await prisma.employee.findUnique({ where: { id }, include: { user: true, dependents: true } });
    if (!emp) return res.status(404).json({ error: "Not found" });
    return res.json(emp);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch employee" });
  }
});

// delete employee (cascades dependents) — management roles only
app.delete("/employees/:id", authenticate, canManageEmployees, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await prisma.employee.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to delete employee" });
  }
});

// create employee — management roles only
app.post("/employees", authenticate, canManageEmployees, async (req, res) => {
  const { name, email, password, employeeId, designation, dateOfJoining, dob, gender, mobile, policyId } = req.body;

  if (!name || !email) return res.status(400).json({ error: "Missing required fields" });

  try {
    // prevent creating duplicate users by email
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: "Email already in use" });

    // create user
    const hashed = password ? await bcrypt.hash(password, 8) : "";
    const newUser = await prisma.user.create({
      data: { name, email, password: hashed, role: "EMPLOYEE" },
    });

    // create employee record (link to user)
    const employee = await prisma.employee.create({
      data: { userId: newUser.id },
      include: { user: true, dependents: true },
    });

    // optionally assign policy
    if (policyId) {
      await prisma.employeePolicy.create({
        data: { employeeId: employee.id, policyId: Number(policyId) },
      }).catch(() => null);
    }

    return res.status(201).json({
      employee: {
        ...employee,
        name: newUser.name,
        email: newUser.email,
      },
      user: newUser,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({
      error: "Failed to create employee",
      details: (e as any)?.message || String(e),
    });
  }
});

// bulk-create employees from a pre-parsed array (management roles only).
// Each row is validated and created independently so one bad row doesn't
// fail the whole batch; per-row failures are collected and returned.
app.post("/employees/bulk", authenticate, canManageEmployees, async (req, res) => {
  const rows = Array.isArray(req.body) ? req.body : Array.isArray(req.body?.employees) ? req.body.employees : null;
  if (!rows) return res.status(400).json({ error: "Expected a JSON array of employees" });

  const created: any[] = [];
  const errors: { row: number; reason: string }[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    const { name, email, password, phone, dob, gender, address, maritalStatus, externalId } = row;
    if (!name || !email) {
      errors.push({ row: i + 1, reason: "Missing required field: name or email" });
      continue;
    }
    try {
      const existing = await prisma.user.findUnique({ where: { email: String(email) } });
      if (existing) {
        errors.push({ row: i + 1, reason: `Email already in use: ${email}` });
        continue;
      }
      const hashed = await bcrypt.hash(String(password || "TempPassword123"), 8);
      const newUser = await prisma.user.create({ data: { name, email, password: hashed, role: "EMPLOYEE" } });
      const employee = await prisma.employee.create({
        data: {
          userId: newUser.id,
          phone: phone || undefined,
          dob: dob ? new Date(dob) : undefined,
          gender: gender || undefined,
          address: address || undefined,
          maritalStatus: maritalStatus || undefined,
          externalId: externalId || undefined,
        },
        include: { user: true },
      });
      created.push(employee);
    } catch (e: any) {
      errors.push({ row: i + 1, reason: e?.message || "Failed to create employee" });
    }
  }

  return res.status(created.length > 0 ? 201 : 400).json({
    createdCount: created.length,
    successCount: created.length,
    failureCount: errors.length,
    created,
    errors,
  });
});

// update employee — management roles only
app.put("/employees/:id", authenticate, canManageEmployees, async (req, res) => {
  const id = Number(req.params.id);
  const { name, email, password, dob, gender, mobile, phone, address, married, externalId, maritalStatus } = req.body;
  try {
    const employee = await prisma.employee.findUnique({ where: { id }, include: { user: true } });
    if (!employee) return res.status(404).json({ error: "Employee not found" });

    const updates: any = {};
    if (name) updates.name = name;
    if (email) updates.email = email;
    if (password) updates.password = password.startsWith("$2") ? password : await bcrypt.hash(password, 8);

    let user = employee.user;
    if (Object.keys(updates).length > 0) {
      user = await prisma.user.update({ where: { id: user.id }, data: updates });
    }

    const empUpdates: any = {};
    if (dob !== undefined) empUpdates.dob = dob ? new Date(dob).toISOString() : undefined;
    if (gender !== undefined) empUpdates.gender = gender || undefined;
    // accept both legacy `mobile` and newer `phone`
    if (mobile !== undefined) empUpdates.phone = mobile || undefined;
    if (phone !== undefined) empUpdates.phone = phone || undefined;
    if (address !== undefined) empUpdates.address = address || undefined;
    if (typeof married !== "undefined") empUpdates.married = !!married;
    // accept a string maritalStatus (e.g. 'single'|'married'|'divorced') and store it
    if (maritalStatus !== undefined) empUpdates.maritalStatus = maritalStatus || undefined;
    // keep the legacy boolean in sync when possible
    if (maritalStatus !== undefined && typeof maritalStatus === "string") {
      empUpdates.married = maritalStatus.toLowerCase() === "married";
    }
    if (externalId !== undefined) empUpdates.externalId = externalId || undefined;

    let updatedEmp = employee;
    if (Object.keys(empUpdates).length > 0) {
      updatedEmp = await prisma.employee.update({ where: { id }, data: empUpdates, include: { user: true } });
    }

    return res.json({ employee: updatedEmp, user });
  } catch (e) {
    const errAny: any = e;
    console.error("Failed to update employee", errAny && errAny.stack ? errAny.stack : errAny);
    return res.status(500).json({ error: "Failed to update employee", details: errAny?.message || String(errAny) });
  }
});

// create dependent (management roles or the owning employee)
app.post("/dependents", authenticate, async (req, res) => {
  const { name, relation, dob, employeeId, policyId } = req.body;
  if (!name || !relation || !employeeId) return res.status(400).json({ error: "Missing required fields" });

  try {
    const user = (req as any).user;

    const emp = await prisma.employee.findUnique({ where: { id: Number(employeeId) } });
    if (!emp) return res.status(404).json({ error: "Employee not found" });

    if (!canManage(user.role) && user.userId !== emp.userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Management-added dependents are trusted immediately; a dependent an
    // employee adds for themselves needs HR review before it's considered final.
    const depData: any = {
      name,
      relation,
      employeeId: Number(employeeId),
      policyId: policyId ? Number(policyId) : undefined,
      dob: dob ? new Date(dob) : undefined,
      gender: req.body.gender || undefined,
      status: canManage(user.role) ? "APPROVED" : "PENDING",
    };
    const dep = await prisma.dependent.create({ data: depData });
    return res.json({ dependent: dep });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to create dependent" });
  }
});

// list dependents (management roles list all; employee lists their own; optional query employeeId/status allowed)
app.get("/dependents", authenticate, async (req, res) => {
  try {
    const user = (req as any).user;
    const qEmployeeId = req.query.employeeId ? Number(req.query.employeeId) : undefined;
    const qStatus = typeof req.query.status === "string" ? req.query.status.toUpperCase() : undefined;
    const statusWhere = qStatus && isValidEnrollmentStatus(qStatus) ? { status: qStatus } : {};

    if (qEmployeeId) {
      const targetEmp = await prisma.employee.findUnique({ where: { id: qEmployeeId } });
      if (!targetEmp) return res.status(404).json({ error: "Employee not found" });
      if (!canManage(user.role) && user.userId !== targetEmp.userId) {
        return res.status(403).json({ error: "Access denied" });
      }
      const deps = await prisma.dependent.findMany({ where: { employeeId: qEmployeeId, ...statusWhere } });
      return res.json(deps);
    }

    // no explicit employee id: management roles get all (with employee+user
    // attached so callers like the pending-requests screen don't need a
    // second round trip), employee gets their own
    if (canManage(user.role)) {
      const deps = await prisma.dependent.findMany({
        where: statusWhere,
        include: { employee: { include: { user: true } }, policy: true },
        orderBy: { createdAt: "desc" },
      });
      return res.json(deps);
    }

    const emp = await prisma.employee.findUnique({ where: { userId: user.userId } });
    if (!emp) return res.status(404).json({ error: "Employee record not found" });
    const deps = await prisma.dependent.findMany({ where: { employeeId: emp.id, ...statusWhere } });
    return res.json(deps);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch dependents" });
  }
});

// request/assign a dependent's policy. Management assigns directly
// (immediately APPROVED); the owning employee can only request one, which
// lands as PENDING until HR reviews it in Pending Requests.
app.post("/dependents/:id/policy", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  const policyId = Number(req.body?.policyId);
  if (!id || !policyId) return res.status(400).json({ error: "policyId is required" });

  try {
    const dep = await prisma.dependent.findUnique({ where: { id } });
    if (!dep) return res.status(404).json({ error: "Dependent not found" });

    const user = (req as any).user;
    const policy = await prisma.policy.findUnique({ where: { id: policyId } });
    if (!policy) return res.status(404).json({ error: "Policy not found" });

    if (canManage(user.role)) {
      const updated = await prisma.dependent.update({ where: { id }, data: { policyId, status: "APPROVED", rejectionReason: null } });
      return res.json(updated);
    }

    const emp = await prisma.employee.findUnique({ where: { userId: user.userId } });
    if (!emp || dep.employeeId !== emp.id) return res.status(403).json({ error: "Access denied" });

    const updated = await prisma.dependent.update({ where: { id }, data: { policyId, status: "PENDING", rejectionReason: null } });
    return res.json(updated);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to assign policy" });
  }
});

// approve or reject a dependent's pending enrollment/policy request (management roles only)
app.put("/dependents/:id/status", authenticate, canManageEmployees, async (req, res) => {
  const id = Number(req.params.id);
  const { status, rejectionReason } = req.body;
  if (!isValidEnrollmentStatus(status)) {
    return res.status(400).json({ error: "Invalid status", allowed: ["PENDING", "APPROVED", "REJECTED"] });
  }
  if (status === "REJECTED" && !rejectionReason) {
    return res.status(400).json({ error: "rejectionReason is required when rejecting" });
  }

  try {
    const dep = await prisma.dependent.findUnique({ where: { id } });
    if (!dep) return res.status(404).json({ error: "Dependent not found" });

    const updated = await prisma.dependent.update({
      where: { id },
      data: {
        status,
        rejectionReason: status === "REJECTED" ? rejectionReason : null,
        // a rejected policy request shouldn't leave a dangling assignment
        policyId: status === "REJECTED" ? null : dep.policyId,
      },
    });
    return res.json(updated);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to update status" });
  }
});

// delete dependent: management roles can delete any; employee can delete own dependent only if not assigned to a policy
app.delete("/dependents/:id", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    const dep = await prisma.dependent.findUnique({ where: { id } });
    if (!dep) return res.status(404).json({ error: "Dependent not found" });

    const user = (req as any).user;

    if (canManage(user.role)) {
      await prisma.dependent.delete({ where: { id } });
      return res.json({ ok: true });
    }

    if (String(user.role || "").toUpperCase() !== "EMPLOYEE") {
      return res.status(403).json({ error: "Access denied" });
    }

    const emp = await prisma.employee.findUnique({ where: { userId: user.userId } });
    if (!emp) return res.status(404).json({ error: "Employee record not found" });
    if (dep.employeeId !== emp.id) return res.status(403).json({ error: "Access denied" });
    if (dep.policyId) return res.status(403).json({ error: "Cannot delete dependent enrolled in a policy" });

    await prisma.dependent.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to delete dependent" });
  }
});

// update dependent: management roles can update any field; employee can update own dependent (but cannot change policy assignment)
app.put("/dependents/:id", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    const dep = await prisma.dependent.findUnique({ where: { id } });
    if (!dep) return res.status(404).json({ error: "Dependent not found" });

    const user = (req as any).user;

    if (canManage(user.role)) {
      const data: any = {};
      if (req.body.name !== undefined) data.name = req.body.name;
      if (req.body.relation !== undefined) data.relation = req.body.relation;
      if (req.body.dob !== undefined) data.dob = req.body.dob ? new Date(req.body.dob) : null;
      if (req.body.gender !== undefined) data.gender = req.body.gender;
      if (req.body.policyId !== undefined) data.policyId = req.body.policyId ? Number(req.body.policyId) : null;
      const updated = await prisma.dependent.update({ where: { id }, data });
      return res.json(updated);
    }

    if (String(user.role || "").toUpperCase() !== "EMPLOYEE") return res.status(403).json({ error: "Access denied" });
    const emp = await prisma.employee.findUnique({ where: { userId: user.userId } });
    if (!emp) return res.status(404).json({ error: "Employee record not found" });
    if (dep.employeeId !== emp.id) return res.status(403).json({ error: "Access denied" });
    if (req.body.policyId !== undefined) return res.status(403).json({ error: "Employees cannot change policy assignment via update" });

    const data: any = {};
    if (req.body.name !== undefined) data.name = req.body.name;
    if (req.body.relation !== undefined) data.relation = req.body.relation;
    if (req.body.dob !== undefined) data.dob = req.body.dob ? new Date(req.body.dob) : null;
    if (req.body.gender !== undefined) data.gender = req.body.gender;

    const updated = await prisma.dependent.update({ where: { id }, data });
    return res.json(updated);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to update dependent" });
  }
});

// get the employer's company profile (singleton row — any authenticated role can view)
app.get("/company", authenticate, async (_req, res) => {
  try {
    const company = await prisma.company.findFirst({ orderBy: { id: "asc" } });
    return res.json(company || null);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch company profile" });
  }
});

// create/update the company profile (management roles only) — upserts the singleton row
app.put("/company", authenticate, canManageEmployees, async (req, res) => {
  const { name, address, phone, email, taxId, hrContactName, hrContactEmail } = req.body;
  if (!name) return res.status(400).json({ error: "Company name is required" });
  try {
    const existing = await prisma.company.findFirst({ orderBy: { id: "asc" } });
    const data = {
      name,
      address: address || undefined,
      phone: phone || undefined,
      email: email || undefined,
      taxId: taxId || undefined,
      hrContactName: hrContactName || undefined,
      hrContactEmail: hrContactEmail || undefined,
    };
    const company = existing
      ? await prisma.company.update({ where: { id: existing.id }, data })
      : await prisma.company.create({ data });
    return res.json(company);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to save company profile" });
  }
});

// Real recent-activity feed (management roles only) — derived from actual
// createdAt/updatedAt timestamps rather than any invented/hardcoded data.
app.get("/activity", authenticate, canManageEmployees, async (_req, res) => {
  try {
    const limit = 8;
    const [recentEmployees, recentDependents, recentAssignments] = await Promise.all([
      prisma.employee.findMany({
        where: { user: { role: "EMPLOYEE" } },
        include: { user: true },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.dependent.findMany({
        include: { employee: { include: { user: true } } },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.employeePolicy.findMany({
        include: { employee: { include: { user: true } }, policy: true },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
    ]);

    const events = [
      ...recentEmployees.map((e) => ({
        id: `employee-${e.id}`,
        type: "employee_added",
        description: `${e.user.name} joined as an employee`,
        timestamp: e.createdAt,
      })),
      ...recentDependents.map((d) => ({
        id: `dependent-${d.id}`,
        type: d.status === "PENDING" ? "dependent_pending" : "dependent_added",
        description: `${d.name} (${d.relation}) added for ${d.employee.user.name}${d.status === "PENDING" ? " — awaiting approval" : ""}`,
        timestamp: d.createdAt,
      })),
      ...recentAssignments.map((a) => ({
        id: `assignment-${a.id}`,
        type: "policy_assigned",
        description: `${a.employee.user.name} enrolled in ${a.policy.name}`,
        timestamp: a.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);

    return res.json(events);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch activity" });
  }
});

// list all user accounts (ADMIN only)
app.get("/users", authenticate, isAdmin, async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { id: "asc" },
    });
    return res.json(users);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch users" });
  }
});

// change a user's role (ADMIN only)
app.put("/users/:id/role", authenticate, isAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { role } = req.body;
  if (!isValidRole(role)) return res.status(400).json({ error: "Invalid role", allowed: ROLE_VALUES });
  try {
    const updated = await prisma.user.update({ where: { id }, data: { role } });
    return res.json({ id: updated.id, email: updated.email, role: updated.role });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to update role" });
  }
});

// ---------------------------------------------------------------------
// IdemFlow integration: premium payments
//
// Flow: this app creates a PENDING Payment and fires a signed webhook at
// IdemFlow (fire-and-forget from the caller's point of view — the HTTP
// response here comes back the moment IdemFlow's receiver has queued the
// event, not when it's actually processed). IdemFlow processes it
// exactly-once, then calls the internal callback below to flip the
// Payment to PAID. If the same Payment is somehow paid twice (double
// click, webhook redelivery), IdemFlow's own idempotency guarantees mean
// the callback simply reports the same PAID result again — never a
// double charge on this side either.
// ---------------------------------------------------------------------

// list the calling employee's own policy enrollments, each with its most
// recent payment status
app.get("/me/policies", authenticate, async (req, res) => {
  try {
    const user = (req as any).user;
    const emp = await prisma.employee.findUnique({ where: { userId: user.userId } });
    if (!emp) return res.status(404).json({ error: "Employee record not found" });

    const enrollments = await prisma.employeePolicy.findMany({
      where: { employeeId: emp.id },
      include: { policy: true, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      orderBy: { createdAt: "desc" },
    });

    return res.json(
      enrollments.map((e) => ({
        id: e.id,
        policy: e.policy,
        latestPayment: e.payments[0] || null,
      }))
    );
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch your policies" });
  }
});

// full payment history for one enrollment (owning employee or management)
app.get("/employee-policies/:id/payments", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const ep = await prisma.employeePolicy.findUnique({ where: { id }, include: { employee: true } });
    if (!ep) return res.status(404).json({ error: "Enrollment not found" });

    const user = (req as any).user;
    if (!canManage(user.role) && ep.employee.userId !== user.userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    const payments = await prisma.payment.findMany({ where: { employeePolicyId: id }, orderBy: { createdAt: "desc" } });
    return res.json(payments);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to fetch payments" });
  }
});

// initiate a premium payment for one enrollment (owning employee or management)
app.post("/employee-policies/:id/pay", authenticate, async (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body?.amount);
  if (!amount || amount <= 0) return res.status(400).json({ error: "A positive amount is required" });

  try {
    const ep = await prisma.employeePolicy.findUnique({ where: { id }, include: { employee: true, policy: true } });
    if (!ep) return res.status(404).json({ error: "Enrollment not found" });

    const user = (req as any).user;
    if (!canManage(user.role) && ep.employee.userId !== user.userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Idempotent at this layer too: if a payment for this enrollment is
    // already PAID, or already PENDING (in flight), don't start a second
    // one -- return the existing attempt instead. This is what actually
    // prevents a double charge from a page refresh/retry after a network
    // hiccup: IdemFlow's own guarantee only applies once an event exists,
    // so "don't even create a second event for the same intent" has to be
    // decided here, by the caller, not by IdemFlow.
    const existing = await prisma.payment.findFirst({
      where: { employeePolicyId: id, status: { in: ["PENDING", "PAID"] } },
      orderBy: { createdAt: "desc" },
    });
    if (existing && existing.status === "PAID") {
      return res.status(200).json({ ...existing, alreadyPaid: true });
    }

    // If there's already a PENDING attempt, retry it (same idempotencyKey,
    // same amount) instead of minting a new one -- covers the case where
    // the first webhook genuinely never reached IdemFlow. Safe either way:
    // IdemFlow is idempotent on that key too.
    let payment = existing;
    if (!payment) {
      try {
        payment = await prisma.payment.create({
          data: { employeePolicyId: id, amount, idempotencyKey: crypto.randomUUID(), status: "PENDING" },
        });
      } catch (createErr: any) {
        // Two truly simultaneous requests can both pass the findFirst check
        // above before either has committed -- the database's own partial
        // unique index (see migration 20260811150800) is what actually
        // makes this impossible to duplicate, same as IdemFlow's own
        // orders.idempotency_key constraint. The loser of that race lands
        // here and just defers to whichever request actually won.
        if (createErr?.code === "P2002") {
          const winner = await prisma.payment.findFirst({
            where: { employeePolicyId: id, status: { in: ["PENDING", "PAID"] } },
            orderBy: { createdAt: "desc" },
          });
          if (!winner) throw createErr;
          return res.status(winner.status === "PAID" ? 200 : 202).json({ ...winner, wonByConcurrentRequest: true });
        }
        throw createErr;
      }
    }

    const webhookBody = JSON.stringify({
      id: payment.idempotencyKey,
      type: "premium.paid",
      resource_id: String(id),
      amount: payment.amount.toFixed(2),
    });
    const signature = crypto.createHmac("sha256", IDEMFLOW_WEBHOOK_SECRET).update(webhookBody).digest("hex");

    try {
      const resp = await fetch(`${IDEMFLOW_RECEIVER_URL}/webhooks/digital-enrollment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Signature": signature },
        body: webhookBody,
      });
      if (!resp.ok) {
        console.error("[IdemFlow] receiver rejected webhook:", resp.status, await resp.text());
      }
    } catch (fetchErr) {
      // The Payment row stays PENDING; IdemFlow's own reaper/replay
      // mechanisms are not in play here since it never even durably saw
      // this event, so this failure mode needs a manual resend for now.
      console.error("[IdemFlow] failed to reach receiver:", fetchErr);
    }

    return res.status(202).json(payment);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to initiate payment" });
  }
});

// IdemFlow calls this once it has processed the payment event.
// Not JWT-protected (there's no logged-in user on this call) — instead
// verified with a shared secret both sides are configured with.
app.post("/internal/payments/webhook-callback", async (req, res) => {
  const secret = req.headers["x-internal-secret"];
  if (secret !== INTERNAL_SHARED_SECRET) {
    return res.status(401).json({ error: "Invalid internal secret" });
  }

  const { idempotencyKey, status } = req.body || {};
  if (!idempotencyKey || (status !== "PAID" && status !== "FAILED")) {
    return res.status(400).json({ error: "idempotencyKey and status (PAID|FAILED) are required" });
  }

  try {
    const payment = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (!payment) return res.status(404).json({ error: "Unknown payment" });

    // Idempotent on this side too: a redelivered callback for an already
    // settled payment is a safe no-op, not an error.
    if (payment.status !== "PENDING") {
      return res.json({ ok: true, alreadySettled: true, payment });
    }

    const updated = await prisma.payment.update({
      where: { idempotencyKey },
      data: { status, paidAt: status === "PAID" ? new Date() : null },
    });
    console.log(`[IdemFlow callback] payment ${idempotencyKey} -> ${status}`);
    return res.json({ ok: true, payment: updated });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Failed to record payment callback" });
  }
});

app.listen(PORT, () => console.log("Digital Enrollment System API listening on", PORT));

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("Running TypeScript seed...");

  const policies = [
    { policyNumber: "POL-1001", name: "Basic Health" },
    { policyNumber: "POL-2001", name: "Premium Health" },
  ];

  for (const p of policies) {
    const exists = await prisma.policy.findUnique({ where: { policyNumber: p.policyNumber } });
    if (!exists) {
      await prisma.policy.create({ data: p });
      console.log("Created policy", p.policyNumber);
    }
  }

  const users = [
    { name: "System Admin", email: "admin@example.com", role: "ADMIN" },
    { name: "Super Manager", email: "supermanager@example.com", role: "SUPER_MANAGER" },
    { name: "Team Manager", email: "manager@example.com", role: "MANAGER" },
    { name: "Sample Employee", email: "employee@example.com", role: "EMPLOYEE" },
  ];

  for (const u of users) {
    const existing = await prisma.user.findUnique({ where: { email: u.email } });
    if (existing) {
      console.log("User already exists:", u.email);
      continue;
    }
    const created = await prisma.user.create({
      data: {
        name: u.name,
        email: u.email,
        password: await bcrypt.hash("password123", 10),
        role: u.role,
      },
    });
    console.log("Created user:", created.email, created.role);

    // Give every seeded user an Employee record so /me and dependents
    // flows work uniformly regardless of role.
    await prisma.employee.create({ data: { userId: created.id } }).catch(() => null);
  }

  console.log("Seed completed.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

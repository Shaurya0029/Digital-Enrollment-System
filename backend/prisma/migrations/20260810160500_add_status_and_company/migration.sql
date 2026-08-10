-- CreateTable
CREATE TABLE "Company" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "taxId" TEXT,
    "hrContactName" TEXT,
    "hrContactEmail" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Dependent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "dob" DATETIME,
    "gender" TEXT,
    "employeeId" INTEGER NOT NULL,
    "policyId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "rejectionReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Dependent_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Dependent_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Dependent" ("createdAt", "dob", "employeeId", "gender", "id", "name", "policyId", "relation", "updatedAt") SELECT "createdAt", "dob", "employeeId", "gender", "id", "name", "policyId", "relation", "updatedAt" FROM "Dependent";
DROP TABLE "Dependent";
ALTER TABLE "new_Dependent" RENAME TO "Dependent";
CREATE TABLE "new_EmployeePolicy" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "employeeId" INTEGER NOT NULL,
    "policyId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmployeePolicy_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmployeePolicy_policyId_fkey" FOREIGN KEY ("policyId") REFERENCES "Policy" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_EmployeePolicy" ("employeeId", "id", "policyId") SELECT "employeeId", "id", "policyId" FROM "EmployeePolicy";
DROP TABLE "EmployeePolicy";
ALTER TABLE "new_EmployeePolicy" RENAME TO "EmployeePolicy";
CREATE UNIQUE INDEX "EmployeePolicy_employeeId_policyId_key" ON "EmployeePolicy"("employeeId", "policyId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

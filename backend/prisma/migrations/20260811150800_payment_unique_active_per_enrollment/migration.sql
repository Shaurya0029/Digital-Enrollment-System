-- The application-level "check for an existing payment, then create one"
-- pattern in POST /employee-policies/:id/pay is not atomic and was proven
-- to race under true concurrency (10 simultaneous requests produced 2 PAID
-- rows for the same enrollment). This partial unique index is the actual
-- guarantee, mirroring IdemFlow's own orders.idempotency_key UNIQUE
-- constraint: at most one PENDING or PAID payment can ever exist per
-- enrollment, enforced by SQLite itself, not by application logic timing.
CREATE UNIQUE INDEX "Payment_active_per_enrollment"
ON "Payment" ("employeePolicyId")
WHERE "status" IN ('PENDING', 'PAID');

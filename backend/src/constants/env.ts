export const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";

// IdemFlow integration: where to publish premium-payment webhooks, and the
// two shared secrets that authenticate each direction of the connection —
// one for the outbound webhook (verified by IdemFlow's receiver), one for
// IdemFlow's callback back into this app (verified below).
export const IDEMFLOW_RECEIVER_URL = process.env.IDEMFLOW_RECEIVER_URL || "http://localhost:8080";
export const IDEMFLOW_WEBHOOK_SECRET = process.env.IDEMFLOW_WEBHOOK_SECRET || "dev-secret";
export const INTERNAL_SHARED_SECRET = process.env.INTERNAL_SHARED_SECRET || "des-idemflow-internal-secret";

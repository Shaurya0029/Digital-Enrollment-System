export const ENROLLMENT_STATUS_VALUES = ["PENDING", "APPROVED", "REJECTED"] as const;

export type EnrollmentStatus = (typeof ENROLLMENT_STATUS_VALUES)[number];

export function isValidEnrollmentStatus(value: unknown): value is EnrollmentStatus {
  return typeof value === "string" && (ENROLLMENT_STATUS_VALUES as readonly string[]).includes(value);
}

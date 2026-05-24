/** Upstash REST token lacks write access (read-only or ACL-restricted). */
export function isRedisPermissionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "UpstashError" &&
    (error.message.includes("NOPERM") ||
      error.message.includes("no permissions"))
  );
}

export const REDIS_WRITE_REQUIRED_MESSAGE =
  "Redis is not writable. In Upstash, use the main REST token (not Read-Only) from the same database as UPSTASH_REDIS_REST_URL.";

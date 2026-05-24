import { getRedis } from "@/lib/redis";
import { LOCK_TTL_SECONDS } from "@/lib/constants";

export class LockAcquisitionError extends Error {
  constructor(message = "Could not acquire distributed lock") {
    super(message);
    this.name = "LockAcquisitionError";
  }
}

/**
 * Acquires a Redis distributed lock (SET NX EX).
 * Returns a release function that deletes the key only if we still own it.
 */
export async function withInventoryLock<T>(
  lockKey: string,
  fn: () => Promise<T>,
  options?: { maxRetries?: number; retryDelayMs?: number },
): Promise<T> {
  const redis = getRedis();
  const token = crypto.randomUUID();
  const maxRetries = options?.maxRetries ?? 25;
  const retryDelayMs = options?.retryDelayMs ?? 40;

  let acquired = false;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const result = await redis.set(lockKey, token, {
      nx: true,
      ex: LOCK_TTL_SECONDS,
    });
    if (result === "OK") {
      acquired = true;
      break;
    }
    await sleep(retryDelayMs);
  }

  if (!acquired) {
    throw new LockAcquisitionError();
  }

  try {
    return await fn();
  } finally {
    const lua = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    await redis.eval(lua, [lockKey], [token]);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

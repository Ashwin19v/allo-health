import { getRedis } from "@/lib/redis";
import { idempotencyCacheKey, IDEMPOTENCY_TTL_SECONDS } from "@/lib/constants";

export type CachedResponse = {
  status: number;
  body: unknown;
};

export async function getIdempotentResponse(
  key: string,
): Promise<CachedResponse | null> {
  const redis = getRedis();
  const cached = await redis.get<string>(idempotencyCacheKey(key));
  if (!cached) return null;
  return JSON.parse(cached) as CachedResponse;
}

export async function cacheIdempotentResponse(
  key: string,
  response: CachedResponse,
): Promise<void> {
  const redis = getRedis();
  await redis.set(idempotencyCacheKey(key), JSON.stringify(response), {
    ex: IDEMPOTENCY_TTL_SECONDS,
  });
}

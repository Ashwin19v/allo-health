/** Default hold window for pending reservations (seconds). */
export const RESERVATION_TTL_SECONDS = Number(
  process.env.RESERVATION_TTL_SECONDS ?? 300,
);

export const LOCK_TTL_SECONDS = 10;
export const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export const inventoryLockKey = (productId: string, warehouseId: string) =>
  `lock:inventory:${productId}:${warehouseId}`;

export const idempotencyCacheKey = (key: string) => `idempotency:${key}`;

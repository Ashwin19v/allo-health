import { ReservationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { withInventoryLock } from "@/lib/lock";
import { inventoryLockKey } from "@/lib/constants";

/**
 * Releases stock for a single expired pending reservation inside a lock + transaction.
 */
export async function releaseExpiredReservation(
  reservationId: string,
): Promise<boolean> {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
  });

  if (!reservation || reservation.status !== ReservationStatus.PENDING) {
    return false;
  }

  if (reservation.expiresAt > new Date()) {
    return false;
  }

  await withInventoryLock(
    inventoryLockKey(reservation.productId, reservation.warehouseId),
    async () => {
      await prisma.$transaction(async (tx) => {
        const current = await tx.reservation.findUnique({
          where: { id: reservationId },
        });
        if (
          !current ||
          current.status !== ReservationStatus.PENDING ||
          current.expiresAt > new Date()
        ) {
          return;
        }

        const inventory = await tx.inventory.findUnique({
          where: {
            productId_warehouseId: {
              productId: current.productId,
              warehouseId: current.warehouseId,
            },
          },
        });

        if (!inventory) return;

        await tx.inventory.update({
          where: {
            productId_warehouseId: {
              productId: current.productId,
              warehouseId: current.warehouseId,
            },
          },
          data: {
            availableStock: inventory.availableStock + current.quantity,
            reservedStock: inventory.reservedStock - current.quantity,
          },
        });

        await tx.reservation.update({
          where: { id: reservationId },
          data: { status: ReservationStatus.RELEASED },
        });
      });
    },
  );

  return true;
}

/** Batch-expire all pending reservations past their expiry time. */
export async function expireStaleReservations(): Promise<number> {
  const stale = await prisma.reservation.findMany({
    where: {
      status: ReservationStatus.PENDING,
      expiresAt: { lt: new Date() },
    },
    select: { id: true },
    take: 100,
  });

  let count = 0;
  for (const { id } of stale) {
    const released = await releaseExpiredReservation(id);
    if (released) count += 1;
  }
  return count;
}

/** Lazy expiry when reading or mutating a reservation. */
export async function ensureReservationActive(
  reservationId: string,
): Promise<{ expired: boolean }> {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
  });

  if (
    !reservation ||
    reservation.status !== ReservationStatus.PENDING ||
    reservation.expiresAt > new Date()
  ) {
    return { expired: false };
  }

  await releaseExpiredReservation(reservationId);
  return { expired: true };
}

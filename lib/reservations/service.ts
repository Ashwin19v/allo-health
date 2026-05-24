import { Prisma, ReservationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { withInventoryLock, LockAcquisitionError } from "@/lib/lock";
import {
  inventoryLockKey,
  RESERVATION_TTL_SECONDS,
} from "@/lib/constants";
import type { CreateReservationInput } from "@/lib/validations/reservation";
import { ensureReservationActive } from "@/lib/reservations/expire";
import { serializeReservation, type ReservationDto } from "@/lib/reservations/serialize";

export class InsufficientStockError extends Error {
  constructor() {
    super("Insufficient available stock");
    this.name = "InsufficientStockError";
  }
}

export class ReservationNotFoundError extends Error {
  constructor() {
    super("Reservation not found");
    this.name = "ReservationNotFoundError";
  }
}

export class InventoryNotFoundError extends Error {
  constructor() {
    super("Inventory not found for product at warehouse");
    this.name = "InventoryNotFoundError";
  }
}

export class ReservationExpiredError extends Error {
  constructor() {
    super("Reservation has expired");
    this.name = "ReservationExpiredError";
  }
}

export class ReservationConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReservationConflictError";
  }
}

const reservationInclude = {
  product: true,
  warehouse: true,
} satisfies Prisma.ReservationInclude;

export async function createReservation(
  input: CreateReservationInput,
  idempotencyKey?: string | null,
): Promise<ReservationDto> {
  if (idempotencyKey) {
    const existing = await prisma.reservation.findUnique({
      where: { idempotencyKey },
      include: reservationInclude,
    });
    if (existing) {
      return serializeReservation(existing);
    }
  }

  const expiresAt = new Date(Date.now() + RESERVATION_TTL_SECONDS * 1000);

  try {
    const reservation = await withInventoryLock(
      inventoryLockKey(input.productId, input.warehouseId),
      async () =>
        prisma.$transaction(async (tx) => {
          const inventory = await tx.$queryRaw<
            Array<{
              productId: string;
              warehouseId: string;
              totalStock: number;
              availableStock: number;
              reservedStock: number;
            }>
          >`
            SELECT "productId", "warehouseId", "totalStock", "availableStock", "reservedStock"
            FROM "Inventory"
            WHERE "productId" = ${input.productId}
              AND "warehouseId" = ${input.warehouseId}
            FOR UPDATE
          `;

          const row = inventory[0];
          if (!row) {
            throw new InventoryNotFoundError();
          }

          if (row.availableStock < input.quantity) {
            throw new InsufficientStockError();
          }

          await tx.inventory.update({
            where: {
              productId_warehouseId: {
                productId: input.productId,
                warehouseId: input.warehouseId,
              },
            },
            data: {
              availableStock: row.availableStock - input.quantity,
              reservedStock: row.reservedStock + input.quantity,
            },
          });

          return tx.reservation.create({
            data: {
              productId: input.productId,
              warehouseId: input.warehouseId,
              quantity: input.quantity,
              status: ReservationStatus.PENDING,
              expiresAt,
              ...(idempotencyKey ? { idempotencyKey } : {}),
            },
            include: reservationInclude,
          });
        }),
    );

    return serializeReservation(reservation);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002" && idempotencyKey) {
        const existing = await prisma.reservation.findUnique({
          where: { idempotencyKey },
          include: reservationInclude,
        });
        if (existing) return serializeReservation(existing);
      }
    }
    throw error;
  }
}

export async function getReservation(id: string): Promise<ReservationDto | null> {
  await ensureReservationActive(id);

  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: reservationInclude,
  });

  if (!reservation) return null;
  return serializeReservation(reservation);
}

export async function confirmReservation(id: string): Promise<ReservationDto> {
  await ensureReservationActive(id);

  const existing = await prisma.reservation.findUnique({ where: { id } });
  if (!existing) throw new ReservationNotFoundError();

  if (existing.status === ReservationStatus.RELEASED) {
    if (existing.expiresAt <= new Date()) {
      throw new ReservationExpiredError();
    }
    throw new ReservationConflictError("Reservation is no longer active");
  }

  if (existing.status === ReservationStatus.CONFIRMED) {
    return serializeReservation(
      await prisma.reservation.findUniqueOrThrow({
        where: { id },
        include: reservationInclude,
      }),
    );
  }

  if (existing.expiresAt <= new Date()) {
    await ensureReservationActive(id);
    throw new ReservationExpiredError();
  }

  try {
    const updated = await withInventoryLock(
      inventoryLockKey(existing.productId, existing.warehouseId),
      async () =>
        prisma.$transaction(async (tx) => {
          const reservation = await tx.reservation.findUnique({
            where: { id },
          });

          if (!reservation) throw new ReservationNotFoundError();

          if (reservation.status === ReservationStatus.CONFIRMED) {
            return tx.reservation.findUniqueOrThrow({
              where: { id },
              include: reservationInclude,
            });
          }

          if (reservation.status !== ReservationStatus.PENDING) {
            throw new ReservationConflictError(
              `Cannot confirm reservation with status ${reservation.status}`,
            );
          }

          if (reservation.expiresAt <= new Date()) {
            throw new ReservationExpiredError();
          }

          const inventory = await tx.inventory.findUnique({
            where: {
              productId_warehouseId: {
                productId: reservation.productId,
                warehouseId: reservation.warehouseId,
              },
            },
          });

          if (!inventory) throw new ReservationNotFoundError();

          await tx.inventory.update({
            where: {
              productId_warehouseId: {
                productId: reservation.productId,
                warehouseId: reservation.warehouseId,
              },
            },
            data: {
              reservedStock: inventory.reservedStock - reservation.quantity,
              totalStock: inventory.totalStock - reservation.quantity,
            },
          });

          return tx.reservation.update({
            where: { id },
            data: { status: ReservationStatus.CONFIRMED },
            include: reservationInclude,
          });
        }),
    );

    return serializeReservation(updated);
  } catch (error) {
    if (error instanceof ReservationExpiredError) {
      await ensureReservationActive(id);
    }
    throw error;
  }
}

export async function releaseReservation(id: string): Promise<ReservationDto> {
  await ensureReservationActive(id);

  const existing = await prisma.reservation.findUnique({ where: { id } });
  if (!existing) throw new ReservationNotFoundError();

  if (existing.status === ReservationStatus.RELEASED) {
    return serializeReservation(
      await prisma.reservation.findUniqueOrThrow({
        where: { id },
        include: reservationInclude,
      }),
    );
  }

  if (existing.status === ReservationStatus.CONFIRMED) {
    throw new ReservationConflictError("Cannot cancel a confirmed purchase");
  }

  const updated = await withInventoryLock(
    inventoryLockKey(existing.productId, existing.warehouseId),
    async () =>
      prisma.$transaction(async (tx) => {
        const reservation = await tx.reservation.findUnique({
          where: { id },
        });

        if (!reservation) throw new ReservationNotFoundError();

        if (reservation.status === ReservationStatus.RELEASED) {
          return tx.reservation.findUniqueOrThrow({
            where: { id },
            include: reservationInclude,
          });
        }

        if (reservation.status === ReservationStatus.CONFIRMED) {
          throw new ReservationConflictError(
            "Cannot cancel a confirmed purchase",
          );
        }

        if (reservation.expiresAt <= new Date()) {
          const inventory = await tx.inventory.findUnique({
            where: {
              productId_warehouseId: {
                productId: reservation.productId,
                warehouseId: reservation.warehouseId,
              },
            },
          });

          if (inventory) {
            await tx.inventory.update({
              where: {
                productId_warehouseId: {
                  productId: reservation.productId,
                  warehouseId: reservation.warehouseId,
                },
              },
              data: {
                availableStock: inventory.availableStock + reservation.quantity,
                reservedStock: inventory.reservedStock - reservation.quantity,
              },
            });
          }

          return tx.reservation.update({
            where: { id },
            data: { status: ReservationStatus.RELEASED },
            include: reservationInclude,
          });
        }

        const inventory = await tx.inventory.findUnique({
          where: {
            productId_warehouseId: {
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
            },
          },
        });

        if (!inventory) throw new ReservationNotFoundError();

        await tx.inventory.update({
          where: {
            productId_warehouseId: {
              productId: reservation.productId,
              warehouseId: reservation.warehouseId,
            },
          },
          data: {
            availableStock: inventory.availableStock + reservation.quantity,
            reservedStock: inventory.reservedStock - reservation.quantity,
          },
        });

        return tx.reservation.update({
          where: { id },
          data: { status: ReservationStatus.RELEASED },
          include: reservationInclude,
        });
      }),
  );

  return serializeReservation(updated);
}

export { LockAcquisitionError };

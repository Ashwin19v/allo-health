import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-errors";
import { createReservationSchema } from "@/lib/validations/reservation";
import {
  cacheIdempotentResponse,
  getIdempotentResponse,
} from "@/lib/idempotency";
import { isRedisConfigured } from "@/lib/redis";
import {
  isRedisPermissionError,
  REDIS_WRITE_REQUIRED_MESSAGE,
} from "@/lib/redis-errors";
import {
  createReservation,
  InsufficientStockError,
  InventoryNotFoundError,
  LockAcquisitionError,
} from "@/lib/reservations/service";
import { prisma } from "@/lib/prisma";
import { serializeReservation } from "@/lib/reservations/serialize";

export async function GET() {
  try {
    const reservations = await prisma.reservation.findMany({
      where: {
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      include: {
        product: true,
        warehouse: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const serialized = reservations.map(serializeReservation);
    return NextResponse.json({ reservations: serialized });
  } catch (error) {
    console.error("[GET /api/reservations]", error);
    return jsonError(500, "Failed to load reservations");
  }
}

export async function POST(request: Request) {
  try {
    const idempotencyKey = request.headers.get("Idempotency-Key")?.trim();

    if (idempotencyKey && isRedisConfigured()) {
      const cached = await getIdempotentResponse(idempotencyKey);
      if (cached) {
        return NextResponse.json(cached.body, { status: cached.status });
      }
    }

    const body = await request.json();
    const parsed = createReservationSchema.safeParse(body);

    if (!parsed.success) {
      return jsonError(400, "Invalid request body", "VALIDATION_ERROR");
    }

    const reservation = await createReservation(
      parsed.data,
      idempotencyKey ?? null,
    );

    const response = NextResponse.json({ reservation }, { status: 201 });

    if (idempotencyKey && isRedisConfigured()) {
      await cacheIdempotentResponse(idempotencyKey, {
        status: 201,
        body: { reservation },
      });
    }

    return response;
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return jsonError(
        409,
        "Not enough stock available for this reservation",
        "INSUFFICIENT_STOCK",
      );
    }
    if (error instanceof LockAcquisitionError) {
      return jsonError(
        409,
        "Inventory is busy, please retry",
        "LOCK_CONTENTION",
      );
    }
    if (error instanceof InventoryNotFoundError) {
      return jsonError(404, "Product inventory not found at warehouse");
    }
    if (isRedisPermissionError(error)) {
      return jsonError(503, REDIS_WRITE_REQUIRED_MESSAGE, "REDIS_NOPERM");
    }
    console.error("[POST /api/reservations]", error);
    return jsonError(500, "Failed to create reservation");
  }
}

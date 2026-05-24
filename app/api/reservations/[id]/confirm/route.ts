import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-errors";
import {
  confirmReservation,
  ReservationConflictError,
  ReservationExpiredError,
  ReservationNotFoundError,
  LockAcquisitionError,
} from "@/lib/reservations/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const reservation = await confirmReservation(id);
    return NextResponse.json({ reservation });
  } catch (error) {
    if (error instanceof ReservationNotFoundError) {
      return jsonError(404, "Reservation not found");
    }
    if (error instanceof ReservationExpiredError) {
      return jsonError(410, "Reservation has expired", "RESERVATION_EXPIRED");
    }
    if (error instanceof ReservationConflictError) {
      return jsonError(409, error.message, "RESERVATION_CONFLICT");
    }
    if (error instanceof LockAcquisitionError) {
      return jsonError(409, "Inventory is busy, please retry", "LOCK_CONTENTION");
    }
    console.error("[POST /api/reservations/:id/confirm]", error);
    return jsonError(500, "Failed to confirm reservation");
  }
}

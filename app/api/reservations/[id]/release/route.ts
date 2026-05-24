import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-errors";
import {
  releaseReservation,
  ReservationConflictError,
  ReservationNotFoundError,
  LockAcquisitionError,
} from "@/lib/reservations/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const reservation = await releaseReservation(id);
    return NextResponse.json({ reservation });
  } catch (error) {
    if (error instanceof ReservationNotFoundError) {
      return jsonError(404, "Reservation not found");
    }
    if (error instanceof ReservationConflictError) {
      return jsonError(409, error.message, "RESERVATION_CONFLICT");
    }
    if (error instanceof LockAcquisitionError) {
      return jsonError(409, "Inventory is busy, please retry", "LOCK_CONTENTION");
    }
    console.error("[POST /api/reservations/:id/release]", error);
    return jsonError(500, "Failed to release reservation");
  }
}

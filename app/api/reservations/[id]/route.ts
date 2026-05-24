import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-errors";
import { getReservation } from "@/lib/reservations/service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const reservation = await getReservation(id);

    if (!reservation) {
      return jsonError(404, "Reservation not found");
    }

    return NextResponse.json({ reservation });
  } catch (error) {
    console.error("[GET /api/reservations/:id]", error);
    return jsonError(500, "Failed to load reservation");
  }
}

import { NextResponse } from "next/server";
import { expireStaleReservations } from "@/lib/reservations/expire";
import { jsonError } from "@/lib/api-errors";

/**
 * Vercel Cron: releases stock for pending reservations past expiresAt.
 * Secured with CRON_SECRET header (see vercel.json).
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret) {
    const expected = `Bearer ${cronSecret}`;
    if (authHeader !== expected) {
      return jsonError(401, "Unauthorized");
    }
  }

  try {
    const expiredCount = await expireStaleReservations();
    return NextResponse.json({ ok: true, expiredCount });
  } catch (error) {
    console.error("[cron expire-reservations]", error);
    return jsonError(500, "Failed to expire reservations");
  }
}

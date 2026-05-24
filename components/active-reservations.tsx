"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, AlertCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { Reservation } from "@/types/api";

export function ActiveReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadReservations() {
      try {
        const res = await fetch("/api/reservations", {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load reservations");
        const data = (await res.json()) as { reservations: Reservation[] };
        setReservations(data.reservations);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load reservations",
        );
      } finally {
        setLoading(false);
      }
    }

    loadReservations();
  }, []);

  if (loading) {
    return (
      <Card className="border-border/50 bg-card/50">
        <CardHeader>
          <CardTitle>Active Reservations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            Loading reservations...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="border-destructive/50">
        <AlertCircle className="size-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (reservations.length === 0) {
    return null;
  }

  return (
    <Card className="border-border/50 bg-gradient-to-br from-card/50 to-card/30 shadow-lg">
      <CardHeader className="pb-4 border-b border-border/50">
        <div className="flex items-center gap-2">
          <Clock className="size-5 text-primary" />
          <div>
            <CardTitle>Active Reservations</CardTitle>
            <CardDescription>
              {reservations.length} reservation
              {reservations.length !== 1 ? "s" : ""} in progress
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-3">
        {reservations.map((reservation) => (
          <Link
            key={reservation.id}
            href={`/reservations/${reservation.id}`}
            className="block p-4 rounded-lg border border-border/50 bg-card/50 hover:border-primary/50 hover:bg-card/80 hover:shadow-md transition-all duration-200 cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                  {reservation.product?.name ?? reservation.productId}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {reservation.warehouse?.name ?? reservation.warehouseId} •{" "}
                  Qty: {reservation.quantity}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  ID: {reservation.id.slice(0, 8)}...
                </p>
              </div>
              <Badge
                variant={
                  reservation.status === "PENDING" ? "default" : "secondary"
                }
                className="whitespace-nowrap ml-2"
              >
                {reservation.status}
              </Badge>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

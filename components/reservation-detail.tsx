"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ApiError, Reservation } from "@/types/api";

type ReservationDetailProps = {
  initialReservation: Reservation;
};

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function statusVariant(
  status: Reservation["status"],
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "PENDING":
      return "default";
    case "CONFIRMED":
      return "secondary";
    case "RELEASED":
      return "outline";
    default:
      return "outline";
  }
}

export function ReservationDetail({
  initialReservation,
}: ReservationDetailProps) {
  const router = useRouter();
  const [reservation, setReservation] = useState(initialReservation);
  const [now, setNow] = useState(Date.now());
  const [actionLoading, setActionLoading] = useState<
    "confirm" | "release" | null
  >(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const expiresAtMs = new Date(reservation.expiresAt).getTime();
  const remainingMs = expiresAtMs - now;
  const isExpired = reservation.status === "PENDING" && remainingMs <= 0;
  const isPending = reservation.status === "PENDING" && !isExpired;

  const pollReservation = useCallback(async () => {
    try {
      const res = await fetch(`/api/reservations/${reservation.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { reservation: Reservation };
      setReservation(data.reservation);
    } catch {
      // silent poll failure
    }
  }, [reservation.id]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    const poll = setInterval(() => {
      void pollReservation();
    }, 3000);
    return () => clearInterval(poll);
  }, [pollReservation]);

  useEffect(() => {
    if (isExpired && reservation.status === "PENDING") {
      void pollReservation();
    }
  }, [isExpired, reservation.status, pollReservation]);

  async function handleConfirm() {
    setActionLoading("confirm");
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/reservations/${reservation.id}/confirm`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        reservation?: Reservation;
      } & ApiError;

      if (res.status === 410) {
        setErrorMessage(data.error ?? "This reservation has expired");
        await pollReservation();
        return;
      }
      if (res.status === 409) {
        setErrorMessage(data.error ?? "Cannot confirm this reservation");
        return;
      }
      if (!res.ok) {
        setErrorMessage(data.error ?? "Failed to confirm");
        return;
      }

      setReservation(data.reservation!);
      toast.success("Purchase confirmed");
      router.refresh();
    } catch {
      setErrorMessage("Network error while confirming");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRelease() {
    setActionLoading("release");
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/reservations/${reservation.id}/release`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        reservation?: Reservation;
      } & ApiError;

      if (res.status === 409) {
        setErrorMessage(data.error ?? "Cannot cancel this reservation");
        return;
      }
      if (!res.ok) {
        setErrorMessage(data.error ?? "Failed to cancel");
        return;
      }

      setReservation(data.reservation!);
      toast.success("Reservation cancelled");
      router.refresh();
    } catch {
      setErrorMessage("Network error while cancelling");
    } finally {
      setActionLoading(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-12">
      <Link
        href="/"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "inline-flex hover:bg-primary/10 transition-colors",
        )}
      >
        <ArrowLeft className="mr-2 size-4" />
        Back to catalog
      </Link>

      <Card className="shadow-lg hover:shadow-xl transition-shadow duration-300">
        <CardHeader className="pb-4 border-b border-border/50">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-2xl">Reservation Details</CardTitle>
              <CardDescription className="font-mono text-xs mt-2 select-all hover:bg-muted p-1 rounded">
                ID: {reservation.id}
              </CardDescription>
            </div>
            <Badge
              variant={statusVariant(reservation.status)}
              className="text-base font-bold"
            >
              {reservation.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          {errorMessage && (
            <Alert
              variant="destructive"
              className="border-destructive/50 bg-destructive/5"
            >
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <dl className="grid gap-4 text-sm">
            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-muted/50 to-muted/30 border border-border/50">
              <dt className="text-muted-foreground font-medium">Product</dt>
              <dd className="font-bold text-foreground text-right">
                {reservation.product?.name ?? reservation.productId}
              </dd>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-muted/50 to-muted/30 border border-border/50">
              <dt className="text-muted-foreground font-medium">Warehouse</dt>
              <dd className="font-bold text-foreground text-right">
                {reservation.warehouse?.name ?? reservation.warehouseId}
              </dd>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-primary/10 to-primary/5 border border-primary/20">
                <dt className="text-muted-foreground font-medium">Quantity</dt>
                <dd className="font-bold text-primary">
                  {reservation.quantity}
                </dd>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-muted/50 to-muted/30 border border-border/50">
                <dt className="text-muted-foreground font-medium">Created</dt>
                <dd className="font-mono text-xs">
                  {new Date(reservation.createdAt).toLocaleString()}
                </dd>
              </div>
            </div>
          </dl>

          {reservation.status === "PENDING" && (
            <div className="rounded-xl border-2 border-primary/30 bg-gradient-to-r from-primary/5 to-accent/5 p-5 flex items-center gap-4">
              <div
                className={`p-3 rounded-lg ${isExpired ? "bg-destructive/20" : "bg-primary/20"}`}
              >
                <Clock
                  className={`size-6 ${isExpired ? "text-destructive" : "text-primary"}`}
                />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-muted-foreground">
                  {isExpired ? "⚠️ Reservation expired" : "⏱️ Time remaining"}
                </p>
                <p
                  className={`text-3xl font-mono font-bold tabular-nums ${isExpired ? "text-destructive" : "text-primary"}`}
                >
                  {formatCountdown(remainingMs)}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-4">
            <Button
              onClick={handleConfirm}
              disabled={!isPending || actionLoading !== null}
              className="flex-1 sm:flex-none font-semibold h-10 hover:shadow-lg hover:shadow-primary/20 transition-all"
            >
              {actionLoading === "confirm" ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Confirming…
                </>
              ) : (
                "✓ Confirm Purchase"
              )}
            </Button>
            <Button
              variant="outline"
              onClick={handleRelease}
              disabled={!isPending || actionLoading !== null}
              className="flex-1 sm:flex-none font-semibold h-10 hover:bg-destructive/5 transition-all"
            >
              {actionLoading === "release" ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Cancelling…
                </>
              ) : (
                "✕ Cancel"
              )}
            </Button>
          </div>

          {reservation.status === "CONFIRMED" && (
            <div className="rounded-lg border-l-4 border-green-500 bg-green-50 dark:bg-green-950/30 p-4">
              <p className="text-sm text-green-800 dark:text-green-400 font-medium">
                ✓ This purchase is confirmed. Inventory has been permanently
                deducted.
              </p>
            </div>
          )}
          {reservation.status === "RELEASED" && (
            <div className="rounded-lg border-l-4 border-yellow-500 bg-yellow-50 dark:bg-yellow-950/30 p-4">
              <p className="text-sm text-yellow-800 dark:text-yellow-400 font-medium">
                This reservation was cancelled or expired. Stock has been
                returned to available inventory.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

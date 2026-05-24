import Link from "next/link";
import { ArrowLeft, Clock, AlertCircle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { prisma } from "@/lib/prisma";
import type { Reservation } from "@/types/api";
import { serializeReservation } from "@/lib/reservations/serialize";

export const dynamic = "force-dynamic";

async function getActiveReservations(): Promise<Reservation[]> {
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

    return reservations.map(serializeReservation);
  } catch (error) {
    console.error("[getActiveReservations]", error);
    return [];
  }
}

export default async function ReservationsPage() {
  const reservations = await getActiveReservations();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95 dark:from-background dark:via-background dark:to-background/90">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-12">
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "inline-flex hover:bg-primary/10 transition-colors mb-8",
          )}
        >
          <ArrowLeft className="mr-2 size-4" />
          Back to catalog
        </Link>

        <div className="mb-8 space-y-2">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter">
            Active Reservations
          </h1>
          <p className="text-lg text-muted-foreground">
            Manage your pending and confirmed reservations
          </p>
        </div>

        {reservations.length === 0 ? (
          <Card className="border-border/50 bg-card/50">
            <CardContent className="pt-12 text-center">
              <Clock className="size-12 text-muted-foreground/40 mx-auto mb-4" />
              <p className="text-muted-foreground font-medium">
                No active reservations yet
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Create a reservation from the catalog to see it here
              </p>
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "mt-6",
                )}
              >
                View Catalog
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/50 bg-gradient-to-br from-card/50 to-card/30 shadow-lg">
            <CardHeader className="pb-4 border-b border-border/50">
              <div className="flex items-center gap-2">
                <Clock className="size-5 text-primary" />
                <div>
                  <CardTitle>
                    {reservations.length} Reservation
                    {reservations.length !== 1 ? "s" : ""}
                  </CardTitle>
                  <CardDescription>
                    Click to view details and manage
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
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate text-lg">
                        {reservation.product?.name ?? reservation.productId}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {reservation.warehouse?.name ?? reservation.warehouseId}{" "}
                        • Qty: {reservation.quantity}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Created{" "}
                        {new Date(reservation.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge
                      variant={
                        reservation.status === "PENDING"
                          ? "default"
                          : "secondary"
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
        )}
      </main>
    </div>
  );
}

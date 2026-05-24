import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { ReservationDetail } from "@/components/reservation-detail";
import { getReservation } from "@/lib/reservations/service";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function ReservationPage({ params }: PageProps) {
  const { id } = await params;

  let reservation;
  try {
    reservation = await getReservation(id);
  } catch {
    notFound();
  }

  if (!reservation) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95 dark:from-background dark:via-background dark:to-background/90">
      <SiteHeader />
      <ReservationDetail initialReservation={reservation} />
    </div>
  );
}

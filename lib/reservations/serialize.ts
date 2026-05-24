import type { Reservation, Product, Warehouse } from "@prisma/client";

export type ReservationDto = {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: Reservation["status"];
  expiresAt: string;
  createdAt: string;
  product?: { id: string; name: string; sku: string; price: string; image: string | null };
  warehouse?: { id: string; name: string; location: string };
};

export function serializeReservation(
  reservation: Reservation & {
    product?: Product;
    warehouse?: Warehouse;
  },
): ReservationDto {
  return {
    id: reservation.id,
    productId: reservation.productId,
    warehouseId: reservation.warehouseId,
    quantity: reservation.quantity,
    status: reservation.status,
    expiresAt: reservation.expiresAt.toISOString(),
    createdAt: reservation.createdAt.toISOString(),
    ...(reservation.product
      ? {
          product: {
            id: reservation.product.id,
            name: reservation.product.name,
            sku: reservation.product.sku,
            price: reservation.product.price.toString(),
            image: reservation.product.image,
          },
        }
      : {}),
    ...(reservation.warehouse
      ? {
          warehouse: {
            id: reservation.warehouse.id,
            name: reservation.warehouse.name,
            location: reservation.warehouse.location,
          },
        }
      : {}),
  };
}

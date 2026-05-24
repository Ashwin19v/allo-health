"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Product, WarehouseStock, ApiError } from "@/types/api";

type ReserveDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product;
  warehouse: WarehouseStock;
};

export function ReserveDialog({
  open,
  onOpenChange,
  product,
  warehouse,
}: ReserveDialogProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);

  async function handleReserve() {
    if (quantity < 1 || quantity > warehouse.availableStock) {
      toast.error(`Enter a quantity between 1 and ${warehouse.availableStock}`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          warehouseId: warehouse.warehouseId,
          quantity,
        }),
      });

      const data = (await res.json()) as { reservation?: { id: string } } & ApiError;

      if (res.status === 409) {
        toast.error(data.error ?? "Could not reserve — stock may have just sold out");
        return;
      }

      if (!res.ok) {
        toast.error(data.error ?? "Failed to create reservation");
        return;
      }

      toast.success("Reservation created");
      onOpenChange(false);
      router.push(`/reservations/${data.reservation!.id}`);
      router.refresh();
    } catch {
      toast.error("Network error while reserving");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reserve stock</DialogTitle>
          <DialogDescription>
            Hold units from {warehouse.warehouseName} ({warehouse.location}) for{" "}
            {product.name}. Pending reservations expire automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="quantity">Quantity</Label>
          <Input
            id="quantity"
            type="number"
            min={1}
            max={warehouse.availableStock}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
          <p className="text-muted-foreground text-xs">
            Available: {warehouse.availableStock} units
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleReserve} disabled={loading || warehouse.availableStock === 0}>
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Reserving…
              </>
            ) : (
              "Reserve"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

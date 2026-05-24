"use client";

import { useState } from "react";
import Image from "next/image";
import { MapPin, Warehouse, TrendingUp } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReserveDialog } from "@/components/reserve-dialog";
import type { Product, WarehouseStock } from "@/types/api";

type ProductCatalogProps = {
  products: Product[];
};

type Selection = {
  product: Product;
  warehouse: WarehouseStock;
};

export function ProductCatalog({ products }: ProductCatalogProps) {
  const [selection, setSelection] = useState<Selection | null>(null);

  if (products.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">
          No products yet. Run the database seed script.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <Card
            key={product.id}
            className="flex flex-col overflow-hidden hover:shadow-lg hover:shadow-primary/10 dark:hover:shadow-primary/20 transition-all duration-300 hover:-translate-y-1"
          >
            {product.image ? (
              <div className="relative aspect-[4/3] bg-gradient-to-br from-muted to-muted/50 overflow-hidden group">
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  className="object-cover group-hover:scale-110 transition-transform duration-500"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
              </div>
            ) : (
              <div className="aspect-[4/3] bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center text-muted-foreground text-sm">
                No image
              </div>
            )}
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <CardTitle className="text-lg leading-tight">
                    {product.name}
                  </CardTitle>
                </div>
                <Badge
                  variant="secondary"
                  className="text-base font-bold bg-gradient-to-r from-accent to-accent/80 text-accent-foreground"
                >
                  ${product.price}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                SKU: {product.sku}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-3">
              {product.warehouses.map((wh) => (
                <div
                  key={wh.warehouseId}
                  className="rounded-xl border border-border/50 p-3.5 space-y-2.5 bg-gradient-to-br from-card/50 to-card/30 dark:from-card/40 dark:to-card/20 hover:border-primary/30 transition-colors duration-300"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <div className="p-1.5 bg-primary/10 rounded-lg">
                      <Warehouse className="size-4 text-primary" />
                    </div>
                    {wh.warehouseName}
                  </div>
                  <p className="text-muted-foreground text-xs flex items-center gap-1.5 font-medium">
                    <MapPin className="size-3.5 text-accent" />
                    {wh.location}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Badge
                      variant="outline"
                      className={`text-xs font-semibold ${wh.availableStock > 0 ? "border-green-200/50 dark:border-green-900/50 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400" : "border-red-200/50 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400"}`}
                    >
                      <TrendingUp className="size-3 mr-1" />
                      {wh.availableStock}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="text-xs font-semibold border-yellow-200/50 dark:border-yellow-900/50 bg-yellow-50 dark:bg-yellow-950/30 text-yellow-700 dark:text-yellow-400"
                    >
                      Reserved: {wh.reservedStock}
                    </Badge>
                    <Badge variant="outline" className="text-xs font-semibold">
                      Total: {wh.totalStock}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    className="w-full font-semibold mt-2 hover:shadow-lg hover:shadow-primary/20 transition-all duration-300"
                    disabled={wh.availableStock === 0}
                    onClick={() => setSelection({ product, warehouse: wh })}
                  >
                    {wh.availableStock === 0 ? "Out of Stock" : "Reserve Now"}
                  </Button>
                </div>
              ))}
            </CardContent>
            <CardFooter className="text-xs text-muted-foreground font-medium pt-3 border-t border-border/30">
              🔒 Race-safe via Redis + Postgres
            </CardFooter>
          </Card>
        ))}
      </div>

      {selection && (
        <ReserveDialog
          open={Boolean(selection)}
          onOpenChange={(open) => !open && setSelection(null)}
          product={selection.product}
          warehouse={selection.warehouse}
        />
      )}
    </>
  );
}

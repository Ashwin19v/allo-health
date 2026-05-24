import { SiteHeader } from "@/components/site-header";
import { ProductCatalog } from "@/components/product-catalog";
import { prisma } from "@/lib/prisma";
import type { Product } from "@/types/api";

export const dynamic = "force-dynamic";

async function getProducts(): Promise<Product[]> {
  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
    include: {
      inventory: { include: { warehouse: true } },
    },
  });

  return products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    price: product.price.toString(),
    image: product.image,
    warehouses: product.inventory.map((inv) => ({
      warehouseId: inv.warehouseId,
      warehouseName: inv.warehouse.name,
      location: inv.warehouse.location,
      totalStock: inv.totalStock,
      availableStock: inv.availableStock,
      reservedStock: inv.reservedStock,
    })),
  }));
}

export default async function HomePage() {
  let products: Product[] = [];
  let loadError: string | null = null;

  try {
    products = await getProducts();
  } catch {
    loadError =
      "Could not load products. Check DATABASE_URL and run prisma db push + seed.";
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background/95 dark:from-background dark:via-background dark:to-background/90">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-12 space-y-4">
          <div className="space-y-2">
            <h1 className="text-5xl md:text-6xl font-bold tracking-tighter bg-gradient-to-r from-primary via-primary/80 to-primary/60 dark:from-primary dark:via-primary/90 dark:to-primary/70 bg-clip-text text-transparent">
              Product Catalog
            </h1>
            <p className="text-lg text-muted-foreground max-w-3xl leading-relaxed font-medium">
              Reserve inventory from any warehouse. Concurrent requests for the
              last unit are serialized with{" "}
              <span className="font-bold text-accent">Redis locks</span> and{" "}
              <span className="font-bold text-accent">Postgres row locks</span>{" "}
              for guaranteed consistency.
            </p>
          </div>
          <div className="flex items-center gap-4 pt-4">
            <div className="h-1 w-12 bg-gradient-to-r from-primary to-accent rounded-full"></div>
            <p className="text-sm text-muted-foreground font-semibold">
              Real-time inventory management
            </p>
          </div>
        </div>

        {loadError ? (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-8 text-center">
            <p className="text-destructive font-semibold">{loadError}</p>
          </div>
        ) : (
          <ProductCatalog products={products} />
        )}
      </main>
    </div>
  );
}

import "dotenv/config";
import { prisma } from "../lib/prisma";

async function main() {
  await prisma.reservation.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  const [sf, ny, austin] = await Promise.all([
    prisma.warehouse.create({
      data: { name: "West Coast Hub", location: "San Francisco, CA" },
    }),
    prisma.warehouse.create({
      data: { name: "East Coast Hub", location: "New York, NY" },
    }),
    prisma.warehouse.create({
      data: { name: "Central Hub", location: "Austin, TX" },
    }),
  ]);

  const products = await Promise.all([
    prisma.product.create({
      data: {
        name: "Wireless Noise-Cancelling Headphones",
        sku: "AUDIO-NC-001",
        price: 249.99,
        image:
          "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
      },
    }),
    prisma.product.create({
      data: {
        name: "Ergonomic Office Chair",
        sku: "FURN-CHAIR-002",
        price: 399.0,
        image:
          "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=800&q=80",
      },
    }),
    prisma.product.create({
      data: {
        name: "Mechanical Keyboard",
        sku: "TECH-KB-003",
        price: 129.5,
        image:
          "https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
    }),
    prisma.product.create({
      data: {
        name: "4K Webcam",
        sku: "TECH-CAM-004",
        price: 89.99,
        image:
          "https://images.unsplash.com/photo-1626581795188-8efb9a00eeec?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
      },
    }),
  ]);

  const stockMatrix: Array<{
    productIndex: number;
    warehouseId: string;
    total: number;
    available: number;
  }> = [
    { productIndex: 0, warehouseId: sf.id, total: 12, available: 12 },
    { productIndex: 0, warehouseId: ny.id, total: 8, available: 8 },
    { productIndex: 0, warehouseId: austin.id, total: 1, available: 1 },
    { productIndex: 1, warehouseId: sf.id, total: 5, available: 5 },
    { productIndex: 1, warehouseId: ny.id, total: 15, available: 15 },
    { productIndex: 2, warehouseId: sf.id, total: 20, available: 20 },
    { productIndex: 2, warehouseId: austin.id, total: 6, available: 6 },
    { productIndex: 3, warehouseId: ny.id, total: 3, available: 3 },
    { productIndex: 3, warehouseId: austin.id, total: 10, available: 10 },
  ];

  for (const row of stockMatrix) {
    await prisma.inventory.create({
      data: {
        productId: products[row.productIndex].id,
        warehouseId: row.warehouseId,
        totalStock: row.total,
        availableStock: row.available,
        reservedStock: 0,
      },
    });
  }

  console.log("Seed complete:");
  console.log(`  ${products.length} products`);
  console.log(`  3 warehouses`);
  console.log(`  ${stockMatrix.length} inventory rows`);
  console.log(
    "  Tip: Austin hub has only 1 headphone unit — use for race testing.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

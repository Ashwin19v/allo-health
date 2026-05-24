export type WarehouseStock = {
  warehouseId: string;
  warehouseName: string;
  location: string;
  totalStock: number;
  availableStock: number;
  reservedStock: number;
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  price: string;
  image: string | null;
  warehouses: WarehouseStock[];
};

export type Warehouse = {
  id: string;
  name: string;
  location: string;
};

export type ReservationStatus = "PENDING" | "CONFIRMED" | "RELEASED";

export type Reservation = {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    price: string;
    image: string | null;
  };
  warehouse?: {
    id: string;
    name: string;
    location: string;
  };
};

export type ApiError = {
  error: string;
  code?: string;
};

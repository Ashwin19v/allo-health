# Allo Inventory Reservation System

```bash
Live url : https://allo-health-eng.vercel.app
```

Production-style take-home exercise: a **multi-warehouse inventory reservation system** built with Next.js 15, Prisma, Supabase Postgres, Upstash Redis, and shadcn/ui.

## Features

- Product catalog with per-warehouse stock (available / reserved / total)
- Race-safe reservation creation (Redis distributed lock + Postgres `FOR UPDATE`)
- Confirm purchase (permanent stock deduction) or cancel (release hold)
- Automatic expiry of pending reservations (Vercel Cron + lazy cleanup on read)
- Idempotency via `Idempotency-Key` header (Redis cache + DB unique constraint)
- Live reservation page with countdown timer and polling (no full page refresh)

## Tech stack

| Layer       | Choice                                                        |
| ----------- | ------------------------------------------------------------- |
| Framework   | Next.js 15 (App Router) + TypeScript (strict)                 |
| Database    | PostgreSQL via Supabase + Prisma 7 ORM (`@prisma/adapter-pg`) |
| Concurrency | Upstash Redis (SET NX EX locks)                               |
| Validation  | Zod                                                           |
| UI          | Tailwind CSS v4 + shadcn/ui + Lucide                          |

## Quick start (local)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy the example file and fill in your credentials:

```bash
cp .env.example .env
```

### 3. Push schema & seed

Use **two** connection strings in `.env`:

- `DATABASE_URL` — Supabase **pooler** (port `6543`) for the running app
- `DIRECT_URL` — Supabase **direct** (port `5432`, host `db.[ref].supabase.co`) for `db push` / migrations

`prisma db push` via the pooler often **hangs**; `DIRECT_URL` fixes that.

```bash
npm run db:push
npm run db:seed
npm run redis:check   # confirms Upstash token can SET/GET/DEL
```

**Upstash `NOPERM` on SET:** use the main **REST token** from your Redis database, not the **Read-Only Token**. URL and token must be from the same database.

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## API endpoints

| Method | Path                            | Description                                                      |
| ------ | ------------------------------- | ---------------------------------------------------------------- |
| `GET`  | `/api/products`                 | Products with stock per warehouse                                |
| `GET`  | `/api/warehouses`               | All warehouses                                                   |
| `POST` | `/api/reservations`             | Create reservation (409 if insufficient stock / lock contention) |
| `GET`  | `/api/reservations/:id`         | Reservation details (lazy-expires if past `expiresAt`)           |
| `POST` | `/api/reservations/:id/confirm` | Confirm purchase (410 if expired)                                |
| `POST` | `/api/reservations/:id/release` | Cancel / release hold                                            |
| `GET`  | `/api/cron/expire-reservations` | Cron job to batch-expire stale reservations                      |

### Create reservation

```bash
curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -d '{"productId":"...","warehouseId":"...","quantity":1}'
```

Optional idempotency:

```bash
curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: my-unique-key-123" \
  -d '{"productId":"...","warehouseId":"...","quantity":1}'
```

### Race-condition test

The seed includes **1 unit** of headphones at the Austin hub. Fire two parallel requests:

```bash
# Replace IDs from your DB / seed output
PRODUCT_ID="..."
WAREHOUSE_ID="..."

curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -d "{\"productId\":\"$PRODUCT_ID\",\"warehouseId\":\"$WAREHOUSE_ID\",\"quantity\":1}" &
curl -X POST http://localhost:3000/api/reservations \
  -H "Content-Type: application/json" \
  -d "{\"productId\":\"$PRODUCT_ID\",\"warehouseId\":\"$WAREHOUSE_ID\",\"quantity\":1}" &
wait
```

One should return `201`, the other `409`.

## Architecture

```mermaid
sequenceDiagram
  participant Client
  participant API as Next.js API
  participant Redis as Upstash Redis
  participant PG as Supabase Postgres

  Client->>API: POST /api/reservations
  API->>Redis: SET lock NX EX (per product+warehouse)
  Redis-->>API: acquired
  API->>PG: BEGIN; SELECT inventory FOR UPDATE
  API->>PG: decrement available, increment reserved
  API->>PG: INSERT reservation PENDING
  API->>PG: COMMIT
  API->>Redis: DEL lock (Lua compare-and-del)
  API-->>Client: 201 Created
```

### Concurrency control

All inventory mutations for a given `(productId, warehouseId)` run inside:

1. **Redis distributed lock** — `SET lock:inventory:{product}:{warehouse} {token} NX EX 10` with short retries. Prevents two app instances from entering the critical section at once.
2. **Postgres row lock** — `SELECT ... FROM "Inventory" ... FOR UPDATE` inside a Prisma transaction. Ensures atomic read-check-write even if Redis were unavailable (defense in depth).
3. **Stock invariant** — `availableStock + reservedStock <= totalStock`; reservations only succeed when `availableStock >= quantity`.

Failed lock acquisition returns **409** (`LOCK_CONTENTION`). Insufficient stock returns **409** (`INSUFFICIENT_STOCK`).

### Expiry mechanism

**Primary: Vercel Cron** (`vercel.json`)

- Runs every minute: `GET /api/cron/expire-reservations`
- Secured with `Authorization: Bearer ${CRON_SECRET}`
- Finds `PENDING` reservations where `expiresAt < now()` and releases stock (same logic as manual cancel)

**Secondary: Lazy cleanup on read**

- `GET /api/reservations/:id`, confirm, and release paths call `ensureReservationActive()` first
- If a pending reservation is past expiry, stock is released before returning/processing

Default hold window: **5 minutes** (`RESERVATION_TTL_SECONDS=300`).

### Idempotency (bonus)

When `Idempotency-Key` header is present:

1. Redis cache checked first (24h TTL) for identical response replay
2. DB unique constraint on `Reservation.idempotencyKey` prevents duplicate rows under concurrent duplicate requests

### Data model

- **Product** — catalog item (SKU, price, optional image)
- **Warehouse** — fulfillment location
- **Inventory** — composite key `(productId, warehouseId)` with stock counters
- **Reservation** — hold record with `PENDING | CONFIRMED | RELEASED` and `expiresAt`

**Confirm** deducts `quantity` from both `reservedStock` and `totalStock` (sale completed).

**Release / expiry** moves `quantity` from `reservedStock` back to `availableStock`.

## Trade-offs

| Decision                                    | Rationale                                          | Cost                                                                  |
| ------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| Redis lock + PG `FOR UPDATE`                | Strong correctness across serverless instances     | Extra latency (~tens of ms) per mutation                              |
| Cron every minute                           | Simple, reliable expiry without background workers | Up to ~1 min delay before cron releases stock (lazy read compensates) |
| Polling every 3s on reservation page        | No WebSockets infra; works on Vercel               | Slightly higher API traffic                                           |
| `db push` vs migrations                     | Faster setup for take-home                         | Production would use `prisma migrate`                                 |
| Supabase env vars included but unused in UI | Ready for future auth/realtime                     | Extra env vars                                                        |

## Project structure

```
app/
  api/                    # Route handlers
  reservations/[id]/      # Reservation detail page
  page.tsx                # Product catalog
components/               # UI + shadcn components
lib/
  reservations/           # Business logic (create, confirm, release, expire)
  lock.ts                 # Redis distributed lock
  idempotency.ts          # Idempotency-Key cache
prisma/
  schema.prisma
  seed.ts
```

## Deploy (Vercel)

1. Connect repo to Vercel
2. Add all env vars from `.env.example`
3. Deploy — `postinstall` runs `prisma generate`
4. Run `prisma db push` against production DB (or use migrations)
5. Seed production once: `npm run db:seed`
6. Cron is configured via `vercel.json`

## License

MIT — take-home exercise submission for Allo Engineering.

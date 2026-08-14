# Letsprint — Printing Business Management System (MVP)

A centralized, web-based system for a printing business (jerseys/uniforms, DTF
shirts, tarpaulin, sintraboard, standees, lanyards, PVC IDs, corporate
giveaways, signage, etc.) that tracks a transaction from quotation through
production to release, with role-based access for admin, staff, production
personnel, and customers.

```
Quotation → Customer Approval → Payment/Terms → Order → Job Order(s) →
Production (per product workflow) → QC → Rework (if needed) →
Fulfillment (Pickup/Delivery/Installation) → Payment Check → Release → Completed
```

## Tech stack

- **Framework:** Next.js 16 (App Router), TypeScript, React Server Components
- **Database:** PostgreSQL
- **ORM:** Prisma 6
- **Auth:** Auth.js (NextAuth v5) with a credentials provider (email + password)
  and **JWT sessions** (chosen over database sessions for simplicity — no
  session table to manage, and the role can be read straight off the token in
  edge middleware)
- **Styling/UI:** Tailwind CSS v4 + hand-rolled shadcn/ui-style components
  (`src/components/ui`) — built from Radix primitives directly rather than
  pulled via the `shadcn` CLI, since this environment's network policy
  blocks `ui.shadcn.com`
- **File uploads:** Local disk under `/public/uploads` by default, behind a
  `StorageDriver` interface (`src/lib/storage.ts`) so an S3-compatible driver
  can be dropped in later via `STORAGE_DRIVER=s3`
- **Validation:** Zod, used in every service function under `src/lib/services`
- **Business logic:** Centralized in `src/lib/services/*.ts` — both the
  Route Handlers (`src/app/api/**`) and the Server Actions backing the UI
  call into the same service functions, so validation/permission/business
  rules/audit-logging are enforced in exactly one place regardless of entry
  point.

## Getting started

### 1. Start PostgreSQL

Either via Docker:

```bash
docker compose up -d
```

or point `DATABASE_URL` at any Postgres 14+ instance you already have
running (a local `postgresql` service works fine too — that's what this
sandbox's demo database used, since Docker wasn't available here).

### 2. Configure environment variables

```bash
cp .env.example .env
```

Fill in `AUTH_SECRET` (generate one with `npx auth secret` or
`openssl rand -base64 32`). The defaults for `DATABASE_URL` match
`docker-compose.yml`.

### 3. Install dependencies, migrate, and seed

```bash
npm install
npx prisma migrate dev
npm run db:seed
```

`npm install` also runs `prisma generate` automatically (via the
`postinstall` script).

> **Note:** `package-lock.json` is intentionally not committed to this
> repository (a limitation of the sandboxed environment this MVP was built
> in — writing that ~230KB generated file byte-for-byte through the
> available push path wasn't practical). Running `npm install` regenerates
> a fresh lockfile locally; nothing else depends on the specific lockfile
> contents.

### 4. Run the app

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) — you'll be redirected
to `/login`.

## Demo accounts

All four seeded accounts share the same password: **`password123`**

| Role | Email | Lands on |
|---|---|---|
| Admin | `admin@demo.com` | `/admin/dashboard` |
| Staff (Sales/Office) | `staff@demo.com` | `/staff/quotations` |
| Production | `production@demo.com` | `/production/queue` |
| Customer | `customer@demo.com` | `/portal/dashboard` |

The seed script also creates:

- Two production workflow templates — **Jersey**
  (Design → Printing → Pressing → Sewing → QC → Sorting → Packing) and
  **Tarp** (Design → Printing → Finishing → QC → Packing)
- One sample customer (linked to `customer@demo.com`) with an approved
  quotation → approved order → two job orders sitting at different points
  in production, so you can see the system mid-flow without any manual
  setup.

## Walking the full lifecycle

1. **Staff** creates a quotation (`/staff/quotations/new`) for a customer.
2. **Customer** reviews and approves it in the portal
   (`/portal/quotations/[id]`).
3. **Staff** converts the approved quotation into an order
   (`/staff/quotations/[id]` → "Convert to order").
4. **Staff** creates one or more job orders under the order, each assigned
   a workflow template (`/staff/orders/[id]`).
5. **Staff** records a payment and verifies it (or an **Admin** grants a
   payment exception) — this opens the production gate (rule: an order
   cannot start production without a verified payment or an exception).
6. **Production** works the queue (`/production/queue`), starting/completing
   stages in sequence. A stage cannot start until the previous one is
   `COMPLETED`.
7. At a stage marked "requires QC" (e.g. the `QC` stage), production enters
   a QC result. **FAIL** auto-creates a rework record and moves the job
   order to `REWORK`; completing rework routes back to QC for a re-check
   rather than skipping ahead. **PASS** advances to the next stage.
8. Once every stage is `COMPLETED`, the job order becomes `READY`.
9. **Staff** releases the job order — this is blocked (and the job order is
   forced to `ON_HOLD`) unless the order's full payment is `VERIFIED` or a
   payment exception is on file.
10. **Staff** records fulfillment (pickup/delivery/installation) and moves
    it through to `COMPLETED`, which completes the job order and, once every
    job order under the order is complete, completes the order itself.
11. **Admin** can watch all of this from `/admin/dashboard` (open
    quotations, active orders/job orders, on-hold-for-payment orders, QC
    fails this week) and `/admin/audit-log` (every status-changing action,
    searchable).

This exact path — including a QC failure and rework cycle — was verified
end-to-end with a scripted browser walkthrough against the seed data before
this MVP was called done.

## Roles & permissions

| Role | Can do |
|---|---|
| **Admin** | Everything: manage users, workflow templates, quotations, orders, payments, release exceptions, view all dashboards |
| **Staff** | Create quotations, orders, job orders; record payments; verify payment proof; manage fulfillment; cannot manage users or workflow templates |
| **Production** | View assigned job orders in their stage(s); update stage status; record QC pass/fail and rework; **cannot see pricing/payment info anywhere** |
| **Customer** | View/approve their own quotations and orders only; upload payment proof; approve design files; track status — no access to other customers' data |

Enforcement happens at two layers:

- **`src/middleware.ts`** — role-gates every `/admin`, `/staff`,
  `/production`, `/portal` route at the edge, before any page renders.
- **`src/lib/api-auth.ts`** (`requireRole`) — every Route Handler and every
  Server Action calls this first, so API access is enforced independently
  of the UI (never "hidden by the UI alone").

Production-role responses additionally strip the `order`/customer/pricing
relation server-side (see `src/app/api/job-orders/[id]/route.ts` and the
production pages, which simply never query pricing fields).

## Business rules enforced in code

These live in `src/lib/services/*.ts`, not just in the UI:

1. **Order → production gate**: an order cannot start production until a
   payment is `VERIFIED` or a `PaymentException` exists
   (`src/lib/services/orders.ts`, checked in `startStage`).
2. **Release gate**: a job order cannot be released without full payment
   `VERIFIED` or an exception; otherwise it's forced to `ON_HOLD` and the
   release call is rejected (`src/lib/services/fulfillment.ts`).
3. **Sequential stages**: a stage can only start once it's `READY`, which
   only happens after the prior stage in the workflow template completes
   (`src/lib/services/job-orders.ts`).
4. **QC FAIL → rework → QC**: a failing QC result auto-creates a
   `ReworkRecord` and moves the job order to `REWORK`; completing rework
   routes back to QC rather than the next stage (`src/lib/services/qc.ts`,
   `src/lib/services/rework.ts`).
5. **Audit log**: every status-changing action writes an `AuditLog` entry
   with actor/action/entity/before/after (`src/lib/audit.ts`, called from
   every service mutation).
6. **Production data isolation**: production-role queries never select
   pricing/payment/customer-contact fields.

## Project structure

```
prisma/schema.prisma        Full data model (Section 4 of the build spec)
prisma/seed.ts               Demo users, workflow templates, sample order
src/auth.ts, auth.config.ts  Auth.js credentials + JWT session config
src/middleware.ts            Role-based route guards
src/lib/services/            Business logic + Zod validation (one place)
src/lib/api-auth.ts          requireRole() guard used by every mutation
src/lib/audit.ts             writeAuditLog() helper
src/lib/storage.ts           Swappable file storage abstraction
src/app/api/**                Route Handlers (the spec's API surface)
src/app/admin, staff,
  production, portal          Role-specific UI, each with its own layout
src/components/ui             Hand-built shadcn-style primitives
src/components/order-detail.tsx   Shared order detail (staff + admin)
src/components/status-timeline.tsx Shared status-timeline component
```

## Out of scope for this MVP

Per the build spec, these are stubbed in the data model (so they can be
built out later without a schema rewrite) but have no UI/logic:

- Inventory & supply lot tracking (`InventoryLot` model exists, unused)
- Rewards/loyalty points (`RewardPoint` model exists, unused)
- Full file-versioning (file upload/attachment works; no version diffing)
- Notifications/email/SMS
- Reporting/analytics beyond the basic admin dashboard counts
- Multi-branch/multi-location support

## Known limitations of this build environment

- `package-lock.json` isn't committed (see above) — run `npm install` to
  generate one.
- The default Next.js `favicon.ico` was dropped rather than committed as
  binary content; the app has no custom favicon.

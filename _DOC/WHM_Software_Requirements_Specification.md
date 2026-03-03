
# WHM – Software Requirements Specification (SRS)

Source References:
- PRD – Internal Inventory & Profit Management System
- UI Description – Operations-First Admin Interface

Target Stack:
- Next.js (TypeScript)
- Supabase (PostgreSQL + Auth)

---

# System Design

- Internal web-based inventory & profit management system
- Desktop-first responsive interface
- Optimized for fast operational workflows (order entry priority)
- Real-time profit calculation
- Automatic stock deduction
- Modular feature-based system:
  - Dashboard
  - Orders
  - Products
  - Inventory
  - Monthly Summary
  - Reports
- Role-based access (Owner / Admin)
- Exportable Excel reports
- Designed to replace Excel-based workflows

---

# Architecture pattern

- Frontend: Next.js (App Router)
- Backend: Next.js API Routes + Server Actions
- Database: Supabase PostgreSQL
- Auth: Supabase Auth
- Architecture Style: Layered Architecture

Layers:
1. Presentation Layer (UI Components)
2. Application Layer (Business Logic / Services)
3. Data Access Layer (Supabase Client)

Pattern:
- Feature-based modular folder structure
- RESTful API design
- DB transaction-based stock updates

---

# State management

- Client State: Zustand
- Server State: TanStack Query
- Form State: React Hook Form
- Validation: Zod

Behavior:
- Real-time profit calculation (client-side preview)
- Server validation before commit
- Query invalidation after order creation
- Optimistic UI updates for inventory

---

# Data flow

1. User opens Create Order drawer
2. User selects SKUs + quantities
3. Client calculates revenue & preview profit
4. Submit to API `/api/orders`
5. Server:
   - Validate payload
   - Fetch SKU cost
   - Calculate total cost
   - Calculate net profit
   - Insert order
   - Insert order_items
   - Deduct stock
   - Insert stock movement
   - Commit transaction
6. Return result
7. Frontend refreshes:
   - Orders
   - Dashboard
   - Inventory
   - Monthly Summary

All stock deduction must be wrapped inside a DB transaction.

---

# Technical Stack

## Frontend
- Next.js (App Router)
- TypeScript
- TailwindCSS
- ShadCN / Radix UI
- TanStack Query
- Zustand
- React Hook Form
- Zod
- Recharts (Charts)

## Backend
- Next.js API Routes
- Supabase Server Client

## Database
- Supabase PostgreSQL
- Row Level Security enabled

## Reporting
- Excel export via `xlsx` or `exceljs`

---

# Authentication Process

- Supabase Email + Password login
- JWT session managed by Supabase
- Session stored securely (HTTP-only cookies)

User Roles:
- owner
- admin

Flow:
1. Login via Supabase
2. Middleware checks session
3. Role validated
4. RLS policies enforce database access rules

---

# Route Design

## App Routes

/login
/dashboard
/orders
/orders/create
/products
/products?type=case
/products?type=design
/inventory
/monthly-summary
/reports

## API Routes

POST   /api/orders
GET    /api/orders
GET    /api/orders/[id]

POST   /api/products
GET    /api/products

POST   /api/inventory/stock-in
POST   /api/inventory/damage

GET    /api/summary/monthly

GET    /api/reports/export

---

# API Design

## POST /api/orders

Request:

{
  "channel": "instagram",
  "date": "2026-03-01",
  "items": [
    {
      "sku_id": "uuid",
      "quantity": 2,
      "selling_price": 350
    }
  ],
  "discount": 50,
  "shipping_cost": 40,
  "commission_fee": 60,
  "other_expense": 0
}

Server Responsibilities:
- Fetch SKU costs
- Calculate total_cost
- Calculate total_revenue
- Calculate net_profit
- Insert order
- Insert order_items
- Deduct stock
- Insert stock movement
- Return summary

Response:

{
  "order_id": "uuid",
  "total_revenue": 650,
  "total_cost": 300,
  "net_profit": 250
}

---

# Database Design ERD

## users (Supabase Auth)
- id (uuid, PK)
- email

## profiles
- id (uuid, PK, FK -> users.id)
- role (owner | admin)
- created_at

## vendors
- id (uuid, PK)
- name
- created_at

## products
- id (uuid, PK)
- sku_code (unique)
- name
- type (case | design)
- cost (decimal)
- price (decimal)
- vendor_id (FK -> vendors.id)
- created_at

## inventory
- id (uuid, PK)
- product_id (FK -> products.id)
- current_stock (integer)
- updated_at

## stock_movements
- id (uuid, PK)
- product_id (FK)
- type (IN | OUT | DAMAGE)
- quantity
- reference_id (order_id optional)
- created_at

## orders
- id (uuid, PK)
- channel (instagram | shopee | line | lazada | tiktok)
- order_date
- total_revenue (decimal)
- total_cost (decimal)
- discount (decimal)
- shipping_cost (decimal)
- commission_fee (decimal)
- other_expense (decimal)
- net_profit (decimal)
- created_by (FK -> users.id)
- created_at

## order_items
- id (uuid, PK)
- order_id (FK -> orders.id)
- product_id (FK -> products.id)
- quantity (integer)
- selling_price (decimal)
- cost_snapshot (decimal)
- created_at

---

# Indexing Strategy

- Index orders(order_date)
- Index orders(channel)
- Index products(type)
- Index inventory(product_id)
- Index stock_movements(product_id)

---

# Relationships Summary

- 1 User → Many Orders
- 1 Order → Many Order Items
- 1 Product → 1 Inventory
- 1 Product → Many Stock Movements
- 1 Vendor → Many Products

---

# Product Objective

Replace Excel  
Reduce errors  
Real-time profit visibility  
Accurate stock control  
Scalable internal system for growth

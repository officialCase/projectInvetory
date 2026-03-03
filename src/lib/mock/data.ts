import type { Vendor, Product, Inventory, Order, OrderItem, StockMovement, AuditFinancialRow } from "@/lib/types";

function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `mock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString().slice(0, 10);
}

export const mockVendors: Vendor[] = [
  { id: "v1", name: "Stock MM", created_at: "2025-01-01" },
  { id: "v2", name: "Serena", created_at: "2025-01-01" },
  { id: "v3", name: "Supplier A", created_at: "2025-01-01" },
];

export const mockProducts: Product[] = [
  { id: "p1", sku_code: "CASE-001", name: "Clear Case", type: "case", cost: 80, price: 150, vendor_id: "v1", created_at: "2025-01-01" },
  { id: "p2", sku_code: "CASE-002", name: "Matte Black Case", type: "case", cost: 85, price: 160, vendor_id: "v1", created_at: "2025-01-01" },
  { id: "p3", sku_code: "DES-001", name: "Floral Design", type: "design", cost: 30, price: 80, vendor_id: "v2", created_at: "2025-01-01" },
  { id: "p4", sku_code: "DES-002", name: "Minimal Line", type: "design", cost: 25, price: 70, vendor_id: "v2", created_at: "2025-01-01" },
];

export const mockInventory: Inventory[] = [
  { id: "i1", product_id: "p1", current_stock: 50, updated_at: now() },
  { id: "i2", product_id: "p2", current_stock: 30, updated_at: now() },
  { id: "i3", product_id: "p3", current_stock: 100, updated_at: now() },
  { id: "i4", product_id: "p4", current_stock: 3, updated_at: now() },
];

export const mockOrders: Order[] = [];
export const mockOrderItems: OrderItem[] = [];
export const mockStockMovements: StockMovement[] = [];
export const mockAuditFinancial: AuditFinancialRow[] = [];

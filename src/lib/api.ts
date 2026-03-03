import type { AuditFinancialRow, Order, OrderLedgerRow, Product, Vendor } from "@/lib/types";

/** Shape of each inventory row from GET /api/inventory */
type InventoryRow = {
  id: string;
  product_id: string;
  current_stock: number;
  updated_at: string;
  products?: { cost?: number; sku_code?: string; name?: string };
};

/** Response of GET /api/summary/monthly */
type MonthlySummary = {
  totalRevenue: number;
  netProfit: number;
  totalOrders: number;
  revenueByChannel: { channel: string; revenue: number; profit: number }[];
  bestSellerEntries: { product: { id: string; sku_code: string; name: string } | null; quantity: number }[];
  stockValue: number;
  nearOutOfStock: { sku: string; name: string; stock: number }[];
};

type CreateAuditFinancialPayload = {
  date: string;
  details: string;
  income: number;
  expense: number;
  total?: number;
  notes?: string;
};

const API = "/api";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Request failed");
  }
  return res.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Request failed");
  }
  return res.json();
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Request failed");
  }
  return res.json();
}

export const api = {
  getVendors: () => get<Vendor[]>(`${API}/vendors`),
  getProducts: (type?: string) =>
    get<Product[]>(`${API}/products${type ? `?type=${type}` : ""}`),
  getProduct: (id: string) => get<Product>(`${API}/products/${id}`),
  getInventory: () => get<InventoryRow[]>(`${API}/inventory`),
  getOrders: () => get<Order[]>(`${API}/orders`),
  getOrderLedger: () => get<OrderLedgerRow[]>(`${API}/orders/ledger`),
  getOrder: (id: string) => get(`${API}/orders/${id}`),
  getOrderItems: (orderId: string) =>
    get<{ items?: unknown[] }>(`${API}/orders/${orderId}`).then((o) => o.items ?? []),
  addOrder: (payload: Parameters<typeof post>[1]) =>
    post<{ order_id: string; total_revenue: number; total_cost: number; net_profit: number }>(`${API}/orders`, payload),
  updateProduct: (id: string, updates: Record<string, unknown>) => patch(`${API}/products/${id}`, updates),
  addProduct: (product: Record<string, unknown>) => post(`${API}/products`, product),
  stockIn: (product_id: string, quantity: number) =>
    post(`${API}/inventory/stock-in`, { product_id, quantity }),
  markDamage: (product_id: string, quantity: number) =>
    post(`${API}/inventory/damage`, { product_id, quantity }),
  setInventoryStock: (product_id: string, current_stock: number) =>
    patch(`${API}/inventory`, { product_id, current_stock }),
  getMonthlySummary: (month: string) => get<MonthlySummary>(`${API}/summary/monthly?month=${month}`),
  getAuditFinancial: () => get<AuditFinancialRow[]>(`${API}/audit-financial`),
  addAuditFinancial: (payload: CreateAuditFinancialPayload) =>
    post<AuditFinancialRow>(`${API}/audit-financial`, payload),
};

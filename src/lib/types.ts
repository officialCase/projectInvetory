export type Channel = "instagram" | "shopee" | "line" | "lazada" | "tiktok";

export type ProductType = "case" | "design";

export interface Vendor {
  id: string;
  name: string;
  created_at: string;
}

export interface Product {
  id: string;
  sku_code: string;
  name: string;
  type: ProductType;
  phone_model?: string;
  collection_name?: string;
  cost: number;
  price: number;
  vendor_id: string;
  created_at: string;
}

export interface Inventory {
  id: string;
  product_id: string;
  current_stock: number;
  updated_at: string;
}

export type StockMovementType = "IN" | "OUT" | "DAMAGE";

export interface StockMovement {
  id: string;
  product_id: string;
  type: StockMovementType;
  quantity: number;
  reference_id: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  channel: Channel;
  order_date: string;
  total_revenue: number;
  total_cost: number;
  discount: number;
  shipping_cost: number;
  commission_fee: number;
  other_expense: number;
  net_profit: number;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  selling_price: number;
  cost_snapshot: number;
  created_at: string;
}

export interface CreateOrderItem {
  product_id: string;
  quantity: number;
  selling_price: number;
}

export interface CreateOrderPayload {
  channel: Channel;
  date: string;
  items: CreateOrderItem[];
  notes?: string;
  discount: number;
  shipping_cost: number;
  commission_fee: number;
  other_expense: number;
}

export interface OrderWithItems extends Order {
  items: (OrderItem & { product?: Product })[];
}

export interface OrderLedgerRow {
  id: string;
  date: string;
  product: "case" | "moodmorph";
  product_name: string;
  sku: string;
  type: "Inflow" | "Outflow";
  inflow_quantity: number;
  outflow_quantity: number;
  sales_channel: string;
  sales: number;
  notes: string;
}

export interface AuditFinancialRow {
  id: string;
  date: string;
  details: string;
  income: number;
  expense: number;
  total: number;
  notes: string;
  total_income: number;
  total_expense: number;
  column1: string;
}

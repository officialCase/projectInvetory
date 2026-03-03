import type { Vendor, Product, Inventory, Order, OrderItem, StockMovement, ProductType, CreateOrderPayload, AuditFinancialRow, Channel } from "@/lib/types";
import {
  mockVendors,
  mockProducts,
  mockInventory,
  mockOrders,
  mockOrderItems,
  mockStockMovements,
  mockAuditFinancial,
} from "./data";

function uuid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `mock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

export function getVendors(): Vendor[] {
  return [...mockVendors];
}

export function getProducts(type?: ProductType): Product[] {
  if (type) return mockProducts.filter((p) => p.type === type);
  return [...mockProducts];
}

export function getProductById(id: string): Product | undefined {
  return mockProducts.find((p) => p.id === id);
}

export function getProductBySkuCode(sku_code: string): Product | undefined {
  return mockProducts.find((p) => p.sku_code.trim().toLowerCase() === sku_code.trim().toLowerCase());
}

export function getInventory(): Inventory[] {
  return [...mockInventory];
}

export function getInventoryByProductId(product_id: string): Inventory | undefined {
  return mockInventory.find((i) => i.product_id === product_id);
}

export function getOrders(): Order[] {
  return [...mockOrders].sort((a, b) => (b.order_date > a.order_date ? 1 : -1));
}

export function getOrderById(id: string): Order | undefined {
  return mockOrders.find((o) => o.id === id);
}

export function getOrderItems(orderId: string): OrderItem[] {
  return mockOrderItems.filter((i) => i.order_id === orderId);
}

export function addOrder(payload: CreateOrderPayload): { order_id: string; total_revenue: number; total_cost: number; net_profit: number } {
  const orderId = uuid();
  let totalRevenue = 0;
  let totalCost = 0;

  const items: OrderItem[] = payload.items.map((item) => {
    const product = getProductById(item.product_id);
    if (!product) throw new Error(`Product ${item.product_id} not found`);
    const costSnapshot = product.cost;
    const lineRevenue = item.quantity * item.selling_price;
    const lineCost = item.quantity * costSnapshot;
    totalRevenue += lineRevenue;
    totalCost += lineCost;
    return {
      id: uuid(),
      order_id: orderId,
      product_id: item.product_id,
      quantity: item.quantity,
      selling_price: item.selling_price,
      cost_snapshot: costSnapshot,
      created_at: now(),
    };
  });

  const discount = payload.discount ?? 0;
  const shipping_cost = payload.shipping_cost ?? 0;
  const commission_fee = payload.commission_fee ?? 0;
  const other_expense = payload.other_expense ?? 0;
  const total_cost = totalCost + shipping_cost;
  const net_profit = totalRevenue - totalCost - discount - shipping_cost - commission_fee - other_expense;

  const order: Order = {
    id: orderId,
    channel: payload.channel,
    order_date: payload.date,
    total_revenue: totalRevenue,
    total_cost: totalCost,
    discount,
    shipping_cost,
    commission_fee,
    other_expense,
    net_profit,
    created_at: now(),
  };

  mockOrders.push(order);
  items.forEach((item) => mockOrderItems.push(item));

  items.forEach((item) => {
    const inv = getInventoryByProductId(item.product_id);
    if (inv) {
      inv.current_stock -= item.quantity;
      inv.updated_at = now();
      mockStockMovements.push({
        id: uuid(),
        product_id: item.product_id,
        type: "OUT",
        quantity: item.quantity,
        reference_id: orderId,
        created_at: now(),
      });
    }
  });

  return {
    order_id: orderId,
    total_revenue: totalRevenue,
    total_cost: totalCost,
    net_profit,
  };
}

export function updateProduct(id: string, updates: Partial<Pick<Product, "cost" | "price" | "name" | "sku_code" | "vendor_id">>): void {
  const p = mockProducts.find((x) => x.id === id);
  if (p) Object.assign(p, updates);
}

export function addProduct(product: Omit<Product, "id" | "created_at">): Product {
  const id = uuid();
  const created_at = new Date().toISOString().slice(0, 10);
  const newProduct: Product = { ...product, id, created_at };
  mockProducts.push(newProduct);
  mockInventory.push({
    id: uuid(),
    product_id: id,
    current_stock: 0,
    updated_at: now(),
  });
  return newProduct;
}

export function setInventoryStock(product_id: string, quantity: number): void {
  const inv = getInventoryByProductId(product_id);
  if (inv) {
    inv.current_stock = Math.max(0, quantity);
    inv.updated_at = now();
  }
}

export function stockIn(product_id: string, quantity: number): void {
  const inv = getInventoryByProductId(product_id);
  if (inv) {
    inv.current_stock += quantity;
    inv.updated_at = now();
    mockStockMovements.push({
      id: uuid(),
      product_id,
      type: "IN",
      quantity,
      reference_id: null,
      created_at: now(),
    });
  }
}

export function markDamage(product_id: string, quantity: number): void {
  const inv = getInventoryByProductId(product_id);
  if (inv) {
    inv.current_stock = Math.max(0, inv.current_stock - quantity);
    inv.updated_at = now();
    mockStockMovements.push({
      id: uuid(),
      product_id,
      type: "DAMAGE",
      quantity,
      reference_id: null,
      created_at: now(),
    });
  }
}

export function getOrdersByDateRange(from: string, to: string): Order[] {
  return mockOrders.filter((o) => o.order_date >= from && o.order_date <= to);
}

export function getOrdersByMonth(yearMonth: string): Order[] {
  const [y, m] = yearMonth.split("-").map(Number);
  return mockOrders.filter((o) => {
    const [oy, om] = o.order_date.split("-").map(Number);
    return oy === y && om === m;
  });
}

export function getAuditFinancial(): AuditFinancialRow[] {
  return [...mockAuditFinancial];
}

/** Create order with given id and items (for CSV import). Deducts inventory and adds stock movements. */
export function createOrderFromImport(params: {
  order_id: string;
  order_date: string;
  channel: Channel;
  items: { product_id: string; quantity: number }[];
}): void {
  const { order_id: orderId, order_date: orderDate, channel, items } = params;
  let totalRevenue = 0;
  let totalCost = 0;
  const orderItems: OrderItem[] = items.map((item) => {
    const product = getProductById(item.product_id);
    if (!product) throw new Error(`Product ${item.product_id} not found`);
    const costSnapshot = product.cost;
    const lineRevenue = item.quantity * product.price;
    const lineCost = item.quantity * costSnapshot;
    totalRevenue += lineRevenue;
    totalCost += lineCost;
    return {
      id: uuid(),
      order_id: orderId,
      product_id: item.product_id,
      quantity: item.quantity,
      selling_price: product.price,
      cost_snapshot: costSnapshot,
      created_at: now(),
    };
  });
  const order: Order = {
    id: orderId,
    channel,
    order_date: orderDate,
    total_revenue: totalRevenue,
    total_cost: totalCost,
    discount: 0,
    shipping_cost: 0,
    commission_fee: 0,
    other_expense: 0,
    net_profit: totalRevenue - totalCost,
    created_at: now(),
  };
  mockOrders.push(order);
  orderItems.forEach((oi) => mockOrderItems.push(oi));
  orderItems.forEach((item) => {
    const inv = getInventoryByProductId(item.product_id);
    if (inv) {
      inv.current_stock -= item.quantity;
      inv.updated_at = now();
      mockStockMovements.push({
        id: uuid(),
        product_id: item.product_id,
        type: "OUT",
        quantity: item.quantity,
        reference_id: orderId,
        created_at: now(),
      });
    }
  });
}

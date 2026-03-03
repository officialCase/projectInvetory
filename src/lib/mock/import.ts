import type { Channel } from "@/lib/types";
import { getColumnIndex, getCell } from "@/lib/csv-parse";
import {
  getProductBySkuCode,
  addProduct,
  setInventoryStock,
  stockIn,
  createOrderFromImport,
  getOrderById,
} from "./index";
import { mockVendors, mockProducts, mockAuditFinancial } from "./data";
import type { AuditFinancialRow } from "@/lib/types";

function uuid() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `mock-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const CHANNELS: Channel[] = ["instagram", "shopee", "line", "lazada", "tiktok"];

function normalizeChannel(s: string): Channel {
  const lower = s.trim().toLowerCase();
  const found = CHANNELS.find((c) => c === lower || lower.includes(c));
  return found ?? "instagram";
}

/** Parse DD/MM/YYYY or DD-MM-YYYY to YYYY-MM-DD */
function parseDateToYYYYMMDD(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return "";
  const parts = trimmed.split(/[/\-.]/);
  if (parts.length !== 3) return trimmed;
  const day = parts[0].padStart(2, "0");
  const month = parts[1].padStart(2, "0");
  const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
  return `${year}-${month}-${day}`;
}

function parseNum(val: string): number {
  const n = parseFloat(val.replace(/,/g, "").trim());
  return isNaN(n) ? 0 : n;
}

export interface ImportResult {
  imported: number;
  errors: string[];
}

const CASE_HEADERS = ["SKU", "Product Name", "Current Stock"];
const SKU_HEADERS = ["SKU", "Design Name", "Quantity"];
const ORDER_HEADERS = ["Date", "SKU", "Inflow Qty", "Outflow Qty", "Sales Channel", "Order ID"];

function requireColumns(headerRow: string[], required: string[]): string | null {
  const missing: string[] = [];
  for (const col of required) {
    const idx = getColumnIndex(headerRow, col);
    if (idx < 0) missing.push(col);
  }
  if (missing.length > 0) return `Missing columns: ${missing.join(", ")}`;
  return null;
}

export function importCaseCsv(rows: string[][]): ImportResult {
  const errors: string[] = [];
  let imported = 0;
  if (rows.length < 2) return { imported: 0, errors: ["CSV must have header and at least one data row"] };
  const header = rows[0];
  const missing = requireColumns(header, CASE_HEADERS);
  if (missing) return { imported: 0, errors: [missing] };

  const idxSku = getColumnIndex(header, "SKU");
  const idxName = getColumnIndex(header, "Product Name");
  const idxStock = getColumnIndex(header, "Current Stock");
  const defaultVendorId = mockVendors[0]?.id ?? "";

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const sku = getCell(row, idxSku);
    const name = getCell(row, idxName);
    const stock = parseNum(getCell(row, idxStock));
    if (!sku) continue;
    const existing = mockProducts.find((p) => p.sku_code.trim().toLowerCase() === sku.trim().toLowerCase());
    if (existing) {
      setInventoryStock(existing.id, stock);
      imported += 1;
    } else {
      try {
        const product = addProduct({
          sku_code: sku,
          name: name || sku,
          type: "case",
          cost: 0,
          price: 0,
          vendor_id: defaultVendorId,
        });
        setInventoryStock(product.id, stock);
        imported += 1;
      } catch (e) {
        errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return { imported, errors };
}

export function importSkuCsv(rows: string[][]): ImportResult {
  const errors: string[] = [];
  let imported = 0;
  if (rows.length < 2) return { imported: 0, errors: ["CSV must have header and at least one data row"] };
  const header = rows[0];
  const missing = requireColumns(header, SKU_HEADERS);
  if (missing) return { imported: 0, errors: [missing] };

  const idxSku = getColumnIndex(header, "SKU");
  const idxDesignName = getColumnIndex(header, "Design Name");
  const idxQty = getColumnIndex(header, "Quantity");
  const defaultVendorId = mockVendors[0]?.id ?? "";

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const sku = getCell(row, idxSku);
    const name = getCell(row, idxDesignName);
    const qty = parseNum(getCell(row, idxQty));
    if (!sku) continue;
    const existing = mockProducts.find((p) => p.sku_code.trim().toLowerCase() === sku.trim().toLowerCase());
    if (existing) {
      setInventoryStock(existing.id, qty);
      imported += 1;
    } else {
      try {
        const product = addProduct({
          sku_code: sku,
          name: name || sku,
          type: "design",
          cost: 0,
          price: 0,
          vendor_id: defaultVendorId,
        });
        setInventoryStock(product.id, qty);
        imported += 1;
      } catch (e) {
        errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return { imported, errors };
}

export function importOrderInOutCsv(rows: string[][]): ImportResult {
  const errors: string[] = [];
  let imported = 0;
  if (rows.length < 2) return { imported: 0, errors: ["CSV must have header and at least one data row"] };
  const header = rows[0];
  const missing = requireColumns(header, ORDER_HEADERS);
  if (missing) return { imported: 0, errors: [missing] };

  const idxDate = getColumnIndex(header, "Date");
  const idxSku = getColumnIndex(header, "SKU");
  const idxInflow = getColumnIndex(header, "Inflow Qty");
  const idxOutflow = getColumnIndex(header, "Outflow Qty");
  const idxChannel = getColumnIndex(header, "Sales Channel");
  const idxOrderId = getColumnIndex(header, "Order ID");

  const orderGroups = new Map<string, { order_date: string; channel: Channel; items: { product_id: string; quantity: number }[] }>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const dateStr = getCell(row, idxDate);
    const sku = getCell(row, idxSku);
    const inflow = parseNum(getCell(row, idxInflow));
    const outflow = parseNum(getCell(row, idxOutflow));
    const channel = normalizeChannel(getCell(row, idxChannel));
    const orderId = getCell(row, idxOrderId);

    const orderDate = parseDateToYYYYMMDD(dateStr) || dateStr;

    if (inflow > 0 && sku) {
      const product = getProductBySkuCode(sku);
      if (product) {
        stockIn(product.id, inflow);
        imported += 1;
      } else {
        errors.push(`Row ${i + 1}: SKU "${sku}" not found`);
      }
    }

    if (outflow > 0 && orderId && sku) {
      const product = getProductBySkuCode(sku);
      if (!product) {
        errors.push(`Row ${i + 1}: SKU "${sku}" not found for order`);
        continue;
      }
      const key = `${orderId}|${orderDate}|${channel}`;
      if (!orderGroups.has(key)) {
        orderGroups.set(key, { order_date: orderDate, channel, items: [] });
      }
      const group = orderGroups.get(key)!;
      const existing = group.items.find((x) => x.product_id === product.id);
      if (existing) existing.quantity += outflow;
      else group.items.push({ product_id: product.id, quantity: outflow });
    }
  }

  for (const [key, group] of orderGroups) {
    const orderId = key.split("|")[0];
    if (getOrderById(orderId)) {
      errors.push(`Order ID "${orderId}" already exists; skipped`);
      continue;
    }
    try {
      createOrderFromImport({
        order_id: orderId,
        order_date: group.order_date,
        channel: group.channel,
        items: group.items,
      });
      imported += 1;
    } catch (e) {
      errors.push(`Order ${orderId}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { imported, errors };
}

export function importAuditFinancialCsv(rows: string[][]): ImportResult {
  const errors: string[] = [];
  let imported = 0;
  if (rows.length < 2) return { imported: 0, errors: ["CSV must have header and at least one data row"] };
  const header = rows[0];
  const dateCol = header.find((h) => h.trim() === "วัน/เดือน/ปี" || h.trim().toLowerCase().includes("date"));
  if (dateCol === undefined) {
    return { imported: 0, errors: ["Missing date column (วัน/เดือน/ปี)"] };
  }

  const idxDate = header.indexOf(dateCol);
  const idxDetails = header.findIndex((h) => h.trim() === "รายละเอียด");
  const idxIncome = header.findIndex((h) => h.trim() === " รายรับ " || h.trim() === "รายรับ");
  const idxExpense = header.findIndex((h) => h.trim() === " รายจ่าย " || h.trim() === "รายจ่าย");
  const idxTotal = header.findIndex((h) => h.trim() === " รวม " || h.trim() === "รวม");
  const idxNotes = header.findIndex((h) => h.includes("หมายเหตุ"));
  const idxTotalIncome = header.findIndex((h) => h.trim() === "ยอดรวมรายรับ");
  const idxTotalExpense = header.findIndex((h) => h.trim() === "ยอดรวมรายจ่าย");
  const idxCol1 = header.findIndex((h) => h.trim() === "คอลัมน์ 1");

  const get = (row: string[], i: number) => (i >= 0 && i < row.length ? (row[i] ?? "").trim() : "");

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const dateStr = get(row, idxDate);
    const date = parseDateToYYYYMMDD(dateStr) || dateStr;
    const details = get(row, idxDetails);
    const income = parseNum(get(row, idxIncome));
    const expense = parseNum(get(row, idxExpense));
    const total = parseNum(get(row, idxTotal));
    const notes = get(row, idxNotes);
    const total_income = parseNum(get(row, idxTotalIncome));
    const total_expense = parseNum(get(row, idxTotalExpense));
    const column1 = get(row, idxCol1);

    const record: AuditFinancialRow = {
      id: uuid(),
      date,
      details,
      income,
      expense,
      total,
      notes,
      total_income,
      total_expense,
      column1,
    };
    mockAuditFinancial.push(record);
    imported += 1;
  }
  return { imported, errors };
}

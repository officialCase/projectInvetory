import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseCsv, getColumnIndex, getCell } from "@/lib/csv-parse";
import { normalizeLongNumberText, parseNum, parseDateToYYYYMMDD } from "@/lib/import-parse";

const ORDER_HEADERS = ["Date", "SKU", "Type", "Sales Channel"];

function isScientificNotationText(value: string): boolean {
  return /^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(value.trim());
}

function requireColumns(headerRow: string[], required: string[]): string | null {
  const missing: string[] = [];
  for (const col of required) {
    const idx = getColumnIndex(headerRow, col);
    if (idx < 0) missing.push(col);
  }
  if (missing.length > 0) return `Missing columns: ${missing.join(", ")}`;
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const csv = typeof body.csv === "string" ? body.csv : "";
    if (!csv.trim()) {
      return NextResponse.json({ error: "csv is required" }, { status: 400 });
    }
    const rows = parseCsv(csv);
    if (rows.length < 2) {
      return NextResponse.json(
        { imported: 0, errors: ["CSV must have header and at least one data row"] },
        { status: 400 }
      );
    }
    const header = rows[0];
    const missing = requireColumns(header, ORDER_HEADERS);
    if (missing) {
      return NextResponse.json({ imported: 0, errors: [missing] }, { status: 400 });
    }

    const idxDate = getColumnIndex(header, "Date");
    const idxSku = getColumnIndex(header, "SKU");
    const idxInflow = getColumnIndex(header, "Inflow Qty") >= 0 ? getColumnIndex(header, "Inflow Qty") : getColumnIndex(header, "Inflow");
    const idxOutflow = getColumnIndex(header, "Outflow Qty") >= 0 ? getColumnIndex(header, "Outflow Qty") : getColumnIndex(header, "Outflow");
    const idxChannel = getColumnIndex(header, "Sales Channel");
    const idxOrderId = getColumnIndex(header, "Order ID");
    const idxType = getColumnIndex(header, "Type");
    const idxSales = getColumnIndex(header, "Sales");
    const idxNotes =
      getColumnIndex(header, "Notes") >= 0
        ? getColumnIndex(header, "Notes")
        : getColumnIndex(header, "Note") >= 0
          ? getColumnIndex(header, "Note")
          : header.findIndex((h) => h.trim().toLowerCase().includes("note") || h.includes("หมายเหตุ"));
    if (idxInflow < 0 && idxOutflow < 0) {
      return NextResponse.json(
        { imported: 0, errors: ["Missing quantity columns: Inflow Qty/Inflow and Outflow Qty/Outflow"] },
        { status: 400 }
      );
    }

    const errors: string[] = [];
    let imported = 0;

    type OrderGroup = {
      order_date: string;
      channel: string;
      sales: number;
      notes: string;
      items: { product_id: string; quantity: number }[];
    };
    const orderGroups = new Map<string, OrderGroup>();
    let carryDate = "";
    let carryChannel = "";
    let carryOrderId = "";
    let carrySales = 0;
    let carryNotes = "";

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.every((cell) => !String(cell ?? "").trim())) continue;

      const dateStr = getCell(row, idxDate);
      const sku = getCell(row, idxSku);
      const typeRaw = getCell(row, idxType).toLowerCase();
      const inflowRaw = parseNum(getCell(row, idxInflow));
      const outflowRaw = parseNum(getCell(row, idxOutflow));
      const channelRaw = getCell(row, idxChannel);
      const orderIdCell = getCell(row, idxOrderId);
      const orderIdRaw = normalizeLongNumberText(orderIdCell);
      const salesRaw = idxSales >= 0 ? getCell(row, idxSales) : "";
      const notesCell = idxNotes >= 0 ? getCell(row, idxNotes) : "";
      const notesRaw = idxNotes >= 0 ? normalizeLongNumberText(notesCell) : "";

      if (orderIdCell && isScientificNotationText(orderIdCell)) {
        errors.push(
          `Row ${i + 1}: Order ID is scientific notation ("${orderIdCell}"). Please set column to Text and re-export CSV.`
        );
        continue;
      }

      if (dateStr) carryDate = parseDateToYYYYMMDD(dateStr) || dateStr;
      if (channelRaw) carryChannel = channelRaw.trim();
      if (orderIdRaw) carryOrderId = orderIdRaw.trim();
      if (salesRaw) carrySales = parseNum(salesRaw);
      if (notesRaw) carryNotes = notesRaw.trim();

      const orderDate = carryDate;
      const channel = (channelRaw || carryChannel || "Vendor").trim();
      const orderId = (orderIdRaw || carryOrderId).trim();
      const sales = salesRaw ? parseNum(salesRaw) : carrySales;
      const notes = (notesRaw || carryNotes || "").trim();

      if (!orderDate) {
        errors.push(`Row ${i + 1}: missing date and no previous date to reuse`);
        continue;
      }
      if (!sku) continue;

      let inflow = inflowRaw;
      let outflow = outflowRaw;
      if (typeRaw.includes("inflow") && inflow === 0 && outflow > 0) {
        inflow = outflow;
        outflow = 0;
      } else if (typeRaw.includes("outflow") && outflow === 0 && inflow > 0) {
        outflow = inflow;
        inflow = 0;
      }

      if (inflow > 0 && sku) {
        const product = await prisma.product.findFirst({
          where: { skuCode: { equals: sku.trim(), mode: "insensitive" } },
          select: { id: true },
        });
        if (product) {
          const inv = await prisma.inventory.findUnique({ where: { productId: product.id } });
          if (inv) {
            await prisma.inventory.update({
              where: { id: inv.id },
              data: { currentStock: inv.currentStock + inflow, updatedAt: new Date() },
            });
            await prisma.stockMovement.create({
              data: { productId: product.id, type: "IN", quantity: inflow, notes },
            });
            imported += 1;
          }
        } else {
          errors.push(`Row ${i + 1}: SKU "${sku}" not found`);
        }
      }

      if (outflow > 0 && sku) {
        const product = await prisma.product.findFirst({
          where: { skuCode: { equals: sku.trim(), mode: "insensitive" } },
          select: { id: true },
        });
        if (!product) {
          errors.push(`Row ${i + 1}: SKU "${sku}" not found for order`);
          continue;
        }
        const groupOrderId = orderId || `ROW-${i + 1}`;
        const key = `${groupOrderId}|${orderDate}|${channel}`;
        if (!orderGroups.has(key)) {
          orderGroups.set(key, { order_date: orderDate, channel, sales, notes, items: [] });
        }
        const group = orderGroups.get(key)!;
        if (sales > 0 && group.sales <= 0) group.sales = sales;
        if (notes && !group.notes) group.notes = notes;
        const existing = group.items.find((x) => x.product_id === product.id);
        if (existing) existing.quantity += outflow;
        else group.items.push({ product_id: product.id, quantity: outflow });
      }
    }

    for (const [, group] of orderGroups) {
      if (group.items.length === 0) continue;
      try {
        let totalRevenue = 0;
        let totalCost = 0;
        const orderItems: { product_id: string; quantity: number; selling_price: number; cost_snapshot: number }[] = [];

        for (const item of group.items) {
          const product = await prisma.product.findUnique({
            where: { id: item.product_id },
            select: { id: true, cost: true, price: true },
          });
          if (!product) {
            errors.push(`Product ${item.product_id} not found`);
            continue;
          }
          const costSnapshot = Number(product.cost);
          const sellingPrice = Number(product.price) || 0;
          const qty = item.quantity;
          totalRevenue += qty * sellingPrice;
          totalCost += qty * costSnapshot;
          orderItems.push({
            product_id: product.id,
            quantity: qty,
            selling_price: sellingPrice,
            cost_snapshot: costSnapshot,
          });
        }

        if (orderItems.length === 0) continue;

        if (group.sales > 0) totalRevenue = group.sales;
        const netProfit = totalRevenue - totalCost;

        await prisma.$transaction(async (tx) => {
          const order = await tx.order.create({
            data: {
              channel: group.channel,
              orderDate: new Date(group.order_date),
              totalRevenue,
              totalCost,
              discount: 0,
              shippingCost: 0,
              commissionFee: 0,
              otherExpense: 0,
              netProfit,
            },
          });
          for (const item of orderItems) {
            await tx.orderItem.create({
              data: {
                orderId: order.id,
                productId: item.product_id,
                quantity: item.quantity,
                sellingPrice: item.selling_price,
                costSnapshot: item.cost_snapshot,
              },
            });
          }
          for (const item of orderItems) {
            const inv = await tx.inventory.findUnique({ where: { productId: item.product_id } });
            if (inv) {
              const newStock = Math.max(0, inv.currentStock - item.quantity);
              await tx.inventory.update({
                where: { id: inv.id },
                data: { currentStock: newStock, updatedAt: new Date() },
              });
              await tx.stockMovement.create({
                data: {
                  productId: item.product_id,
                  type: "OUT",
                  quantity: item.quantity,
                  notes: group.notes,
                  referenceId: order.id,
                },
              });
            }
          }
        });
        imported += 1;
      } catch (e) {
        errors.push(`Order: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    return NextResponse.json({ imported, errors });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Import failed" },
      { status: 500 }
    );
  }
}

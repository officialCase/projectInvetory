import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import * as XLSX from "xlsx";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    if (!type || !from || !to) {
      return NextResponse.json(
        { error: "type, from, and to query params required" },
        { status: 400 }
      );
    }

    const wb = XLSX.utils.book_new();
    const fromDate = new Date(from);
    const toDate = new Date(to);

    if (type === "order" || type === "profit") {
      const orders = await prisma.order.findMany({
        where: { orderDate: { gte: fromDate, lte: toDate } },
        orderBy: { orderDate: "asc" },
        select: {
          id: true,
          orderDate: true,
          channel: true,
          totalRevenue: true,
          totalCost: true,
          netProfit: true,
        },
      });
      const rows = orders.map((o) => ({
        id: o.id,
        order_date: o.orderDate.toISOString().slice(0, 10),
        channel: o.channel,
        total_revenue: Number(o.totalRevenue),
        total_cost: Number(o.totalCost),
        net_profit: Number(o.netProfit),
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, type === "order" ? "Orders" : "Profit");
    } else if (type === "inventory") {
      const rows = await prisma.inventory.findMany({
        include: { product: true },
        orderBy: { product: { skuCode: "asc" } },
      });
      const sheetRows = rows.map((r) => ({
        sku: r.product.skuCode,
        name: r.product.name,
        type: r.product.type,
        current_stock: r.currentStock,
        cost: Number(r.product.cost),
        stock_value: r.currentStock * Number(r.product.cost),
      }));
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, ws, "Inventory");
    } else if (type === "tax") {
      const orders = await prisma.order.findMany({
        where: { orderDate: { gte: fromDate, lte: toDate } },
        select: {
          totalRevenue: true,
          totalCost: true,
          shippingCost: true,
          commissionFee: true,
          otherExpense: true,
          discount: true,
          netProfit: true,
        },
      });
      const totalRevenue = orders.reduce((s, o) => s + Number(o.totalRevenue), 0);
      const totalCost = orders.reduce((s, o) => s + Number(o.totalCost), 0);
      const totalExpenses = orders.reduce(
        (s, o) =>
          s +
          Number(o.shippingCost) +
          Number(o.commissionFee) +
          Number(o.otherExpense) +
          Number(o.discount),
        0
      );
      const netProfit = orders.reduce((s, o) => s + Number(o.netProfit), 0);
      const ws = XLSX.utils.aoa_to_sheet([
        ["Tax Summary", ""],
        ["Period", `${from} to ${to}`],
        [],
        ["Total Revenue", totalRevenue],
        ["Total Cost of Goods", totalCost],
        ["Total Expenses", totalExpenses],
        ["Net Profit", netProfit],
      ]);
      XLSX.utils.book_append_sheet(wb, ws, "Tax Summary");
    } else {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const filename = type === "inventory" ? `inventory-${from}-${to}.xlsx` : `${type}-report-${from}-${to}.xlsx`;
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Export failed" },
      { status: 500 }
    );
  }
}

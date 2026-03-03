import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const movements = await prisma.stockMovement.findMany({
      include: {
        product: {
          select: { id: true, skuCode: true, name: true, type: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const orderIds = [...new Set(movements.map((m) => m.referenceId).filter((id): id is string => !!id))];
    const orders =
      orderIds.length > 0
        ? await prisma.order.findMany({
            where: { id: { in: orderIds } },
            select: { id: true, channel: true, totalRevenue: true, orderDate: true },
          })
        : [];
    const orderMap = new Map(orders.map((o) => [o.id, o]));

    return NextResponse.json(
      movements.map((m) => {
        const order = m.referenceId ? orderMap.get(m.referenceId) : undefined;
        const type = m.type === "IN" ? "Inflow" : "Outflow";
        const isInflow = m.type === "IN";
        return {
          id: m.id,
          date: (order?.orderDate ?? m.createdAt).toISOString().slice(0, 10),
          product: m.product.type === "design" ? "moodmorph" : "case",
          product_name: m.product.name,
          sku: m.product.skuCode,
          type,
          inflow_quantity: isInflow ? m.quantity : 0,
          outflow_quantity: isInflow ? 0 : m.quantity,
          sales_channel: order?.channel ?? "",
          sales: order ? Number(order.totalRevenue) : 0,
          notes: m.notes ?? "",
        };
      })
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to fetch order ledger";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

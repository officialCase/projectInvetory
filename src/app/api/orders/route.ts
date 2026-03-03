import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { CreateOrderPayload } from "@/lib/types";

function serializeOrder(o: {
  id: string;
  channel: string;
  orderDate: Date;
  totalRevenue: unknown;
  totalCost: unknown;
  discount: unknown;
  shippingCost: unknown;
  commissionFee: unknown;
  otherExpense: unknown;
  netProfit: unknown;
  createdAt: Date;
}) {
  return {
    id: o.id,
    channel: o.channel,
    order_date: o.orderDate.toISOString().slice(0, 10),
    total_revenue: Number(o.totalRevenue),
    total_cost: Number(o.totalCost),
    discount: Number(o.discount),
    shipping_cost: Number(o.shippingCost),
    commission_fee: Number(o.commissionFee),
    other_expense: Number(o.otherExpense),
    net_profit: Number(o.netProfit),
    created_at: o.createdAt.toISOString(),
  };
}

export async function GET() {
  try {
    const rows = await prisma.order.findMany({
      orderBy: { orderDate: "desc" },
    });
    return NextResponse.json(rows.map(serializeOrder));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to fetch orders";
    console.error("[GET /api/orders]", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: CreateOrderPayload = await request.json();
    const {
      channel,
      date,
      items,
      notes = "",
      discount = 0,
      shipping_cost = 0,
      commission_fee = 0,
      other_expense = 0,
    } = body;
    if (!channel || !date || !items?.length) {
      return NextResponse.json(
        { error: "channel, date, and at least one item are required" },
        { status: 400 }
      );
    }

    let totalRevenue = 0;
    let totalCost = 0;
    const orderItems: { product_id: string; quantity: number; selling_price: number; cost_snapshot: number }[] = [];

    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.product_id },
        select: { id: true, cost: true, price: true },
      });
      if (!product) {
        return NextResponse.json(
          { error: `Product ${item.product_id} not found` },
          { status: 400 }
        );
      }
      const costSnapshot = Number(product.cost);
      const sellingPrice = Number(item.selling_price) ?? 0;
      const qty = Number(item.quantity) ?? 0;
      totalRevenue += qty * sellingPrice;
      totalCost += qty * costSnapshot;
      orderItems.push({
        product_id: product.id,
        quantity: qty,
        selling_price: sellingPrice,
        cost_snapshot: costSnapshot,
      });
    }

    const netProfit =
      totalRevenue -
      totalCost -
      Number(discount) -
      Number(shipping_cost) -
      Number(commission_fee) -
      Number(other_expense);

    const orderId = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          channel,
          orderDate: new Date(date),
          totalRevenue,
          totalCost,
          discount: Number(discount),
          shippingCost: Number(shipping_cost),
          commissionFee: Number(commission_fee),
          otherExpense: Number(other_expense),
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
              notes: String(notes ?? "").trim(),
              referenceId: order.id,
            },
          });
        }
      }
      return order.id;
    });

    return NextResponse.json({
      order_id: orderId,
      total_revenue: totalRevenue,
      total_cost: totalCost,
      net_profit: netProfit,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create order";
    console.error("[POST /api/orders]", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

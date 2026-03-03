import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        orderItems: {
          include: { product: true },
        },
      },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const items = order.orderItems.map((oi) => ({
      id: oi.id,
      order_id: oi.orderId,
      product_id: oi.productId,
      quantity: oi.quantity,
      selling_price: Number(oi.sellingPrice),
      cost_snapshot: Number(oi.costSnapshot),
      created_at: oi.createdAt.toISOString(),
      product: {
        id: oi.product.id,
        sku_code: oi.product.skuCode,
        name: oi.product.name,
        type: oi.product.type,
        cost: Number(oi.product.cost),
        price: Number(oi.product.price),
      },
    }));
    const serialized = {
      id: order.id,
      channel: order.channel,
      order_date: order.orderDate.toISOString().slice(0, 10),
      total_revenue: Number(order.totalRevenue),
      total_cost: Number(order.totalCost),
      discount: Number(order.discount),
      shipping_cost: Number(order.shippingCost),
      commission_fee: Number(order.commissionFee),
      other_expense: Number(order.otherExpense),
      net_profit: Number(order.netProfit),
      created_at: order.createdAt.toISOString(),
      items,
    };
    return NextResponse.json(serialized);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch order" },
      { status: 500 }
    );
  }
}

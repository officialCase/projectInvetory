import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json({ error: "month=YYYY-MM required" }, { status: 400 });
    }
    const [y, m] = month.split("-").map(Number);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);

    const orders = await prisma.order.findMany({
      where: {
        orderDate: { gte: start, lte: end },
      },
      select: { id: true, channel: true, totalRevenue: true, netProfit: true },
    });

    const totalRevenue = orders.reduce((s, o) => s + Number(o.totalRevenue), 0);
    const netProfit = orders.reduce((s, o) => s + Number(o.netProfit), 0);
    const totalOrders = orders.length;

    const channelRevenue: Record<string, { revenue: number; profit: number }> = {};
    orders.forEach((o) => {
      if (!channelRevenue[o.channel]) channelRevenue[o.channel] = { revenue: 0, profit: 0 };
      channelRevenue[o.channel].revenue += Number(o.totalRevenue);
      channelRevenue[o.channel].profit += Number(o.netProfit);
    });
    const revenueByChannel = Object.entries(channelRevenue).map(([channel, v]) => ({
      channel,
      revenue: v.revenue,
      profit: v.profit,
    }));

    const productsForName = await prisma.product.findMany({
      select: { id: true, skuCode: true, name: true },
    });
    const productMap = new Map(productsForName.map((p) => [p.id, { id: p.id, sku_code: p.skuCode, name: p.name }]));

    const orderIds = orders.map((o) => o.id);
    let bestSellerEntries: { product: { id: string; sku_code: string; name: string } | null; quantity: number }[] = [];
    if (orderIds.length > 0) {
      const itemRows = await prisma.orderItem.findMany({
        where: { orderId: { in: orderIds } },
        select: { productId: true, quantity: true },
      });
      const bestSellerMap: Record<string, number> = {};
      itemRows.forEach((row) => {
        bestSellerMap[row.productId] = (bestSellerMap[row.productId] ?? 0) + row.quantity;
      });
      bestSellerEntries = Object.entries(bestSellerMap)
        .map(([productId, quantity]) => ({ product: productMap.get(productId) ?? null, quantity }))
        .filter((e) => e.product)
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);
    }

    const inventory = await prisma.inventory.findMany({
      select: { productId: true, currentStock: true },
    });
    const allProducts = await prisma.product.findMany({ select: { id: true, cost: true } });
    const productCostMap = new Map(allProducts.map((p) => [p.id, Number(p.cost)]));
    const stockValue = inventory.reduce(
      (s, inv) => s + inv.currentStock * (productCostMap.get(inv.productId) ?? 0),
      0
    );
    const lowStockThreshold = 5;
    const nearOutOfStock = inventory
      .filter((inv) => inv.currentStock < lowStockThreshold)
      .map((inv) => {
        const p = productMap.get(inv.productId);
        return { sku: p?.sku_code ?? "-", name: p?.name ?? "-", stock: inv.currentStock };
      });

    return NextResponse.json({
      totalRevenue,
      netProfit,
      totalOrders,
      revenueByChannel,
      bestSellerEntries,
      stockValue,
      nearOutOfStock,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch summary" },
      { status: 500 }
    );
  }
}

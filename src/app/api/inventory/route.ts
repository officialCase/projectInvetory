import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const rows = await prisma.inventory.findMany({
      include: {
        product: {
          include: { vendor: true },
        },
      },
      orderBy: { product: { skuCode: "asc" } },
    });
    const data = rows.map((r) => ({
      id: r.id,
      product_id: r.productId,
      current_stock: r.currentStock,
      updated_at: r.updatedAt.toISOString(),
      products: {
        id: r.product.id,
        sku_code: r.product.skuCode,
        name: r.product.name,
        type: r.product.type,
        phone_model: r.product.phoneModel ?? undefined,
        collection_name: r.product.collectionName ?? undefined,
        cost: Number(r.product.cost),
        vendor_id: r.product.vendorId,
        vendors: r.product.vendor ? { id: r.product.vendor.id, name: r.product.vendor.name } : null,
      },
    }));
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch inventory" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { product_id, current_stock } = body;
    if (!product_id || current_stock == null) {
      return NextResponse.json(
        { error: "product_id and current_stock required" },
        { status: 400 }
      );
    }
    const stock = Math.max(0, Number(current_stock));
    await prisma.inventory.updateMany({
      where: { productId: product_id },
      data: { currentStock: stock, updatedAt: new Date() },
    });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to update inventory" },
      { status: 500 }
    );
  }
}

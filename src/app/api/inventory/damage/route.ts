import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { product_id, quantity } = body;
    if (!product_id || quantity == null) {
      return NextResponse.json(
        { error: "product_id and quantity are required" },
        { status: 400 }
      );
    }
    const qty = Number(quantity);
    if (isNaN(qty) || qty <= 0) {
      return NextResponse.json({ error: "quantity must be positive" }, { status: 400 });
    }
    const inv = await prisma.inventory.findUnique({ where: { productId: product_id } });
    if (!inv) {
      return NextResponse.json({ error: "Product inventory not found" }, { status: 404 });
    }
    const newStock = Math.max(0, inv.currentStock - qty);
    await prisma.inventory.update({
      where: { id: inv.id },
      data: { currentStock: newStock, updatedAt: new Date() },
    });
    await prisma.stockMovement.create({
      data: { productId: product_id, type: "DAMAGE", quantity: qty },
    });
    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to record damage" },
      { status: 500 }
    );
  }
}

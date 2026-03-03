import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function serializeProduct(p: {
  id: string;
  skuCode: string;
  name: string;
  type: string;
  phoneModel: string | null;
  collectionName: string | null;
  cost: unknown;
  price: unknown;
  vendorId: string | null;
  createdAt: Date;
}) {
  return {
    id: p.id,
    sku_code: p.skuCode,
    name: p.name,
    type: p.type,
    phone_model: p.phoneModel ?? undefined,
    collection_name: p.collectionName ?? undefined,
    cost: Number(p.cost),
    price: Number(p.price),
    vendor_id: p.vendorId,
    created_at: p.createdAt.toISOString(),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const where = type === "case" || type === "design" ? { type } : undefined;
    const rows = await prisma.product.findMany({
      where,
      orderBy: { skuCode: "asc" },
    });
    return NextResponse.json(rows.map(serializeProduct));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to fetch products";
    console.error("[GET /api/products]", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sku_code, name, type, cost, price, vendor_id, phone_model, collection_name } = body;
    if (!sku_code || !name || !type || !phone_model) {
      return NextResponse.json(
        { error: "sku_code, name, type, and phone_model are required" },
        { status: 400 }
      );
    }
    if (type !== "case" && type !== "design") {
      return NextResponse.json({ error: "type must be case or design" }, { status: 400 });
    }
    const product = await prisma.product.create({
      data: {
        skuCode: String(sku_code).trim(),
        name: String(name).trim(),
        type,
        phoneModel: String(phone_model).trim(),
        collectionName: String(collection_name ?? "").trim() || null,
        cost: Number(cost) ?? 0,
        price: Number(price) ?? 0,
        vendorId: vendor_id || null,
      },
    });
    await prisma.inventory.create({
      data: { productId: product.id, currentStock: 0 },
    });
    return NextResponse.json(serializeProduct(product));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Failed to create product";
    console.error("[POST /api/products]", e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

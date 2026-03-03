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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });
    return NextResponse.json(serializeProduct(product));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch product" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const data: {
      cost?: number;
      price?: number;
      name?: string;
      skuCode?: string;
      vendorId?: string | null;
      phoneModel?: string | null;
      collectionName?: string | null;
    } = {};
    if (body.cost !== undefined) data.cost = Number(body.cost);
    if (body.price !== undefined) data.price = Number(body.price);
    if (body.name !== undefined) data.name = body.name;
    if (body.sku_code !== undefined) data.skuCode = body.sku_code;
    if (body.vendor_id !== undefined) data.vendorId = body.vendor_id;
    if (body.phone_model !== undefined) data.phoneModel = body.phone_model || null;
    if (body.collection_name !== undefined) data.collectionName = body.collection_name || null;
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }
    const product = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(serializeProduct(product));
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && e.code === "P2025") {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to update product" },
      { status: 500 }
    );
  }
}

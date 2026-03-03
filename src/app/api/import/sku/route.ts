import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseCsv, getColumnIndex, getCell } from "@/lib/csv-parse";
import { parseNum } from "@/lib/import-parse";

const SKU_HEADERS = ["SKU", "Collection Name", "iPhone Model", "Design Name", "Quantity"];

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
    const missing = requireColumns(header, SKU_HEADERS);
    if (missing) {
      return NextResponse.json({ imported: 0, errors: [missing] }, { status: 400 });
    }

    const idxSku = getColumnIndex(header, "SKU");
    const idxCollectionName = getColumnIndex(header, "Collection Name");
    const idxPhoneModel = getColumnIndex(header, "iPhone Model");
    const idxDesignName = getColumnIndex(header, "Design Name");
    const idxQty = getColumnIndex(header, "Quantity");

    const firstVendor = await prisma.vendor.findFirst({ select: { id: true } });
    const defaultVendorId = firstVendor?.id ?? null;

    const errors: string[] = [];
    let imported = 0;

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const sku = getCell(row, idxSku);
      const collectionName = idxCollectionName >= 0 ? getCell(row, idxCollectionName) : "";
      const phoneModel = idxPhoneModel >= 0 ? getCell(row, idxPhoneModel) : "";
      const designName = getCell(row, idxDesignName);
      const qty = parseNum(getCell(row, idxQty));
      if (!sku) continue;

      const existing = await prisma.product.findFirst({
        where: { skuCode: { equals: sku.trim(), mode: "insensitive" } },
        select: { id: true },
      });

      if (existing) {
        await prisma.inventory.updateMany({
          where: { productId: existing.id },
          data: { currentStock: Math.max(0, qty), updatedAt: new Date() },
        });
        const updateData: { collectionName: string | null; phoneModel: string | null; name?: string } = {
          collectionName: collectionName?.trim() || null,
          phoneModel: phoneModel?.trim() || null,
        };
        if (designName?.trim()) updateData.name = designName.trim();
        await prisma.product.update({ where: { id: existing.id }, data: updateData });
        imported += 1;
      } else {
        try {
          const product = await prisma.product.create({
            data: {
              skuCode: sku.trim(),
              name: (designName || sku).trim(),
              type: "design",
              collectionName: collectionName?.trim() || null,
              phoneModel: phoneModel?.trim() || null,
              cost: 0,
              price: 0,
              vendorId: defaultVendorId,
            },
          });
          await prisma.inventory.create({
            data: { productId: product.id, currentStock: Math.max(0, qty) },
          });
          imported += 1;
        } catch (e) {
          errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
        }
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

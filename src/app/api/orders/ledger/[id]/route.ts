import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const notes = String(body.notes ?? "");

    const updated = await prisma.stockMovement.update({
      where: { id },
      data: { notes },
      select: { id: true, notes: true },
    });

    return NextResponse.json(updated);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to update note" },
      { status: 500 }
    );
  }
}

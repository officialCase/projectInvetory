import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const rows = await prisma.auditFinancial.findMany({
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        date: r.date.toISOString().slice(0, 10),
        details: r.details,
        income: Number(r.income),
        expense: Number(r.expense),
        total: Number(r.total),
        notes: r.notes,
        total_income: Number(r.totalIncome),
        total_expense: Number(r.totalExpense),
        column1: r.column1,
        created_at: r.createdAt.toISOString(),
      }))
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to fetch audit financial" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const date = String(body.date ?? "").trim();
    const details = String(body.details ?? "").trim();
    const notes = String(body.notes ?? "").trim();
    const income = Number(body.income ?? 0);
    const expense = Number(body.expense ?? 0);
    const total = body.total !== undefined ? Number(body.total) : income - expense;

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }
    if (!details) {
      return NextResponse.json({ error: "description is required" }, { status: 400 });
    }
    if ([income, expense, total].some((n) => Number.isNaN(n))) {
      return NextResponse.json({ error: "income/expense/total must be numbers" }, { status: 400 });
    }

    const row = await prisma.auditFinancial.create({
      data: {
        date: new Date(date),
        details,
        income,
        expense,
        total,
        notes,
        totalIncome: income,
        totalExpense: expense,
        column1: "",
      },
    });

    return NextResponse.json({
      id: row.id,
      date: row.date.toISOString().slice(0, 10),
      details: row.details,
      income: Number(row.income),
      expense: Number(row.expense),
      total: Number(row.total),
      notes: row.notes,
      total_income: Number(row.totalIncome),
      total_expense: Number(row.totalExpense),
      column1: row.column1,
      created_at: row.createdAt.toISOString(),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to create audit financial record" },
      { status: 500 }
    );
  }
}

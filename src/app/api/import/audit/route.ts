import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseCsv } from "@/lib/csv-parse";
import { parseNum, parseDateToYYYYMMDD } from "@/lib/import-parse";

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
    const dateCol = header.find((h) => h.trim() === "วัน/เดือน/ปี" || h.trim().toLowerCase().includes("date"));
    if (dateCol === undefined) {
      return NextResponse.json(
        { imported: 0, errors: ["Missing date column (วัน/เดือน/ปี)"] },
        { status: 400 }
      );
    }

    const idxDate = header.indexOf(dateCol);
    const idxDetails = header.findIndex((h) => h.trim() === "รายละเอียด");
    const idxIncome = header.findIndex((h) => h.trim() === " รายรับ " || h.trim() === "รายรับ");
    const idxExpense = header.findIndex((h) => h.trim() === " รายจ่าย " || h.trim() === "รายจ่าย");
    const idxTotal = header.findIndex((h) => h.trim() === " รวม " || h.trim() === "รวม");
    const idxNotes = header.findIndex((h) => h.includes("หมายเหตุ"));
    const idxTotalIncome = header.findIndex((h) => h.trim() === "ยอดรวมรายรับ");
    const idxTotalExpense = header.findIndex((h) => h.trim() === "ยอดรวมรายจ่าย");
    const idxCol1 = header.findIndex((h) => h.trim() === "คอลัมน์ 1");
    const requiredIndexes = [
      { name: "รายละเอียด", idx: idxDetails },
      { name: "รายรับ", idx: idxIncome },
      { name: "รายจ่าย", idx: idxExpense },
      { name: "รวม", idx: idxTotal },
      { name: "หมายเหตุ", idx: idxNotes },
    ].filter((x) => x.idx < 0);
    if (requiredIndexes.length > 0) {
      return NextResponse.json(
        { imported: 0, errors: [`Missing columns: ${requiredIndexes.map((x) => x.name).join(", ")}`] },
        { status: 400 }
      );
    }

    const get = (row: string[], i: number) => (i >= 0 && i < row.length ? (row[i] ?? "").trim() : "");

    const errors: string[] = [];
    let imported = 0;
    let currentDate = "";

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.every((cell) => !String(cell ?? "").trim())) continue;
      const dateStr = get(row, idxDate);
      if (dateStr) {
        currentDate = parseDateToYYYYMMDD(dateStr) || dateStr;
      }
      if (!currentDate) {
        errors.push(`Row ${i + 1}: missing date and no previous date to reuse`);
        continue;
      }
      const details = get(row, idxDetails);
      const income = parseNum(get(row, idxIncome));
      const expense = parseNum(get(row, idxExpense));
      const total = parseNum(get(row, idxTotal));
      const notes = get(row, idxNotes);
      const total_income = parseNum(get(row, idxTotalIncome));
      const total_expense = parseNum(get(row, idxTotalExpense));
      const column1 = get(row, idxCol1);
      if (!details && income === 0 && expense === 0 && total === 0 && !notes) continue;

      try {
        await prisma.auditFinancial.create({
          data: {
            date: new Date(currentDate),
            details,
            income,
            expense,
            total,
            notes,
            totalIncome: total_income,
            totalExpense: total_expense,
            column1,
          },
        });
        imported += 1;
      } catch (e) {
        errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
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

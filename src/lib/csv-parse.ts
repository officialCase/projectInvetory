/**
 * Parse CSV string into rows (array of columns per row).
 * Handles quoted fields that may contain commas and newlines.
 * First row is treated as header.
 */
export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let i = 0;
  const len = csvText.length;

  while (i < len) {
    const row: string[] = [];
    while (i < len) {
      if (csvText[i] === '"') {
        i += 1;
        let cell = "";
        while (i < len) {
          if (csvText[i] === '"') {
            i += 1;
            if (i < len && csvText[i] === '"') {
              cell += '"';
              i += 1;
            } else {
              break;
            }
          } else {
            cell += csvText[i];
            i += 1;
          }
        }
        row.push(cell);
        if (i < len && csvText[i] === ",") i += 1;
        else if (i < len && (csvText[i] === "\n" || csvText[i] === "\r")) break;
      } else {
        let cell = "";
        while (i < len && csvText[i] !== "," && csvText[i] !== "\n" && csvText[i] !== "\r") {
          cell += csvText[i];
          i += 1;
        }
        row.push(cell.trim());
        if (i < len && csvText[i] === ",") i += 1;
        else if (i < len && (csvText[i] === "\n" || csvText[i] === "\r")) break;
      }
    }
    if (row.length > 0) rows.push(row);
    if (i < len && csvText[i] === "\r") i += 1;
    if (i < len && csvText[i] === "\n") i += 1;
  }

  return rows;
}

/** Get index of column by header name (trimmed, case-insensitive). */
export function getColumnIndex(headerRow: string[], columnName: string): number {
  const normalized = columnName.trim().toLowerCase();
  const idx = headerRow.findIndex((h) => h.trim().toLowerCase() === normalized);
  return idx;
}

/** Get column value from row by index; empty string if out of range. */
export function getCell(row: string[], index: number): string {
  if (index < 0 || index >= row.length) return "";
  return (row[index] ?? "").trim();
}

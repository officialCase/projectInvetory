import type { Channel } from "@/lib/types";

const CHANNELS: Channel[] = ["instagram", "shopee", "line", "lazada", "tiktok"];

export function parseNum(val: string): number {
  const normalized = String(val)
    .replace(/[฿\s]/g, "")
    .replace(/,/g, "")
    .trim();
  const n = parseFloat(normalized);
  return isNaN(n) ? 0 : n;
}

/**
 * Keep long numeric identifiers as plain text.
 * Converts scientific notation like "5.82416E+17" to "582416000000000000".
 * Note: if precision was already lost by spreadsheet, original exact digits cannot be recovered.
 */
export function normalizeLongNumberText(val: string): string {
  const raw = String(val ?? "").trim();
  if (!raw) return "";
  if (!/[eE]/.test(raw)) return raw;
  const match = raw.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!match) return raw;

  const sign = match[1] === "-" ? "-" : "";
  const intPart = match[2];
  const fracPart = match[3] ?? "";
  const exponent = parseInt(match[4], 10);
  if (Number.isNaN(exponent)) return raw;

  const digits = `${intPart}${fracPart}`;
  const decimalPos = intPart.length + exponent;

  let plain: string;
  if (decimalPos <= 0) {
    plain = `0.${"0".repeat(Math.abs(decimalPos))}${digits}`;
  } else if (decimalPos >= digits.length) {
    plain = `${digits}${"0".repeat(decimalPos - digits.length)}`;
  } else {
    plain = `${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
  }

  // Cleanup trailing decimal zeros.
  plain = plain.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
  return `${sign}${plain}`;
}

/** Parse DD/MM/YYYY or DD-MM-YYYY to YYYY-MM-DD */
export function parseDateToYYYYMMDD(val: string): string {
  const trimmed = String(val).trim();
  if (!trimmed) return "";
  const parts = trimmed.split(/[/\-.]/);
  if (parts.length !== 3) return trimmed;
  const day = parts[0].padStart(2, "0");
  const month = parts[1].padStart(2, "0");
  const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
  return `${year}-${month}-${day}`;
}

export function normalizeChannel(s: string): Channel {
  const lower = s.trim().toLowerCase();
  const found = CHANNELS.find((c) => c === lower || lower.includes(c));
  return found ?? "instagram";
}

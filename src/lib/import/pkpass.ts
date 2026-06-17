// Pure parser for the `pass.json` inside an Apple Wallet `.pkpass` bundle.
// A .pkpass is a Zip; the barcode payload (an IATA BCBP string) lives in
// `barcodes[0].message` (current schema) or the legacy `barcode.message`.
// `relevantDate` / `expirationDate`, when present, give us a year anchor for
// the BCBP day-of-year resolution. No native imports → node-safe and tested;
// the Zip/file I/O lives separately in pkpassFile.ts.

export interface PkpassParseResult {
  ok: boolean;
  message?: string; // the raw barcode string (BCBP)
  anchorYear?: number; // year from relevantDate / expirationDate, if available
  error?: string;
}

interface BarcodeLike {
  message?: unknown;
  format?: unknown;
  messageEncoding?: unknown;
}

const asNonEmptyString = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length > 0 ? v : undefined;

// Pull the 4-digit year out of an ISO-8601 date string (e.g.
// "2026-08-14T08:34Z" -> 2026). Returns undefined for anything unparseable.
const yearFromIsoDate = (v: unknown): number | undefined => {
  const s = asNonEmptyString(v);
  if (!s) return undefined;
  const m = /^(\d{4})-\d{2}-\d{2}/.exec(s);
  if (!m) return undefined;
  const year = Number.parseInt(m[1] as string, 10);
  return year >= 1970 && year <= 2100 ? year : undefined;
};

export const parsePassJson = (json: unknown): PkpassParseResult => {
  if (typeof json !== 'object' || json === null) return { ok: false, error: 'not a pass' };
  const pass = json as Record<string, unknown>;

  const barcodes = Array.isArray(pass.barcodes) ? (pass.barcodes as BarcodeLike[]) : [];
  const primary =
    barcodes.find((b) => asNonEmptyString(b?.message)) ??
    (pass.barcode as BarcodeLike | undefined);

  const message = asNonEmptyString(primary?.message);
  if (!message) return { ok: false, error: 'no barcode in pass' };

  const anchorYear = yearFromIsoDate(pass.relevantDate) ?? yearFromIsoDate(pass.expirationDate);
  return { ok: true, message, ...(anchorYear !== undefined ? { anchorYear } : {}) };
};

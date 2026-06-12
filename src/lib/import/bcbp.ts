// Pure parser for IATA BCBP (Bar Coded Boarding Pass, Resolution 792) — the
// fixed-width string encoded in the Aztec / QR / PDF417 barcode on every
// boarding pass. Parsing it makes the import airline-independent and 100%
// offline. No native imports → node-safe and unit-tested.
//
// Privacy: we deliberately extract ONLY the flight itinerary (route, carrier,
// flight number, day-of-year, seat, compartment). Passenger name and PNR /
// booking reference are present in the data but are never returned or stored.

export interface BcbpLeg {
  from: string; // departure IATA, e.g. 'YUL'
  to: string; // arrival IATA, e.g. 'FRA'
  carrier: string; // operating carrier code, e.g. 'AC'
  flightNumber: string; // normalized without leading zeros, e.g. '834'
  dayOfYear: number; // Julian day of flight, 1..366 (NaN if unreadable)
  seat?: string; // normalized, e.g. '1A'
  compartment?: string; // booking class / compartment code, e.g. 'F'
}

export interface BcbpResult {
  ok: boolean;
  legs: BcbpLeg[];
  error?: string;
}

// Per-leg mandatory block length. Fields, relative to the block start:
//   PNR(7) From(3) To(3) Carrier(3) Flight(5) Julian(3) Compartment(1)
//   Seat(4) Sequence(5) Status(1) ConditionalSize(2 hex) = 37 chars.
// In leg 1 this block starts at offset 23 (after format code, leg count,
// 20-char name and the e-ticket indicator). Each following leg repeats the
// same 37-char block, each followed by its own conditional block.
const SEGMENT_LEN = 37;
const FIRST_SEGMENT_OFFSET = 23;

const field = (raw: string, start: number, len: number): string =>
  raw.substring(start, start + len).trim();

// '001A' -> '1A'; '12C' -> '12C'; '' -> undefined. BCBP zero-pads the row.
const normalizeSeat = (raw: string): string | undefined => {
  const t = raw.trim();
  if (!t) return undefined;
  const m = /^0*(\d+)([A-Z])$/.exec(t);
  return m ? `${m[1]}${m[2]}` : t;
};

// '0834' -> '834'; '0010' -> '10'; '0000' -> '0000' (don't blank it out).
const normalizeFlightNumber = (raw: string): string => raw.replace(/^0+(?=\d)/, '');

interface Segment {
  leg: BcbpLeg;
  conditionalSize: number; // NaN when the hex size field is unreadable
}

// Read one per-leg mandatory block at `base`. Returns null when the block is
// truncated or the route fields aren't valid 3-letter IATA codes.
const readSegment = (raw: string, base: number): Segment | null => {
  if (raw.length < base + SEGMENT_LEN) return null;

  const from = field(raw, base + 7, 3).toUpperCase();
  const to = field(raw, base + 10, 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) return null;

  const carrier = field(raw, base + 13, 3).toUpperCase();
  const flightNumber = normalizeFlightNumber(field(raw, base + 16, 5));
  const julian = field(raw, base + 21, 3);
  const compartment = field(raw, base + 24, 1);
  const seat = normalizeSeat(raw.substring(base + 25, base + 29));
  const condHex = raw.substring(base + 35, base + 37);

  const dayOfYear = /^\d{1,3}$/.test(julian) ? Number.parseInt(julian, 10) : Number.NaN;
  const conditionalSize = /^[0-9A-Fa-f]{2}$/.test(condHex)
    ? Number.parseInt(condHex, 16)
    : Number.NaN;

  return {
    leg: {
      from,
      to,
      carrier,
      flightNumber,
      dayOfYear,
      ...(seat ? { seat } : {}),
      ...(compartment ? { compartment } : {}),
    },
    conditionalSize,
  };
};

// Parse a raw BCBP barcode string into its flight legs. Never throws; returns
// ok:false only when not a single leg could be parsed. For multi-leg passes
// with a truncated/corrupt conditional block, returns as many legs as could be
// read and discards the rest.
export const parseBcbp = (raw: string): BcbpResult => {
  if (typeof raw !== 'string') return { ok: false, legs: [], error: 'empty' };
  const s = raw.replace(/[\r\n]+$/, '');
  if (s.length < 60 || s[0] !== 'M') {
    return { ok: false, legs: [], error: 'not a boarding pass' };
  }
  const legCount = /^\d$/.test(s[1] ?? '') ? Number.parseInt(s[1] as string, 10) : Number.NaN;
  if (!Number.isInteger(legCount) || legCount < 1) {
    return { ok: false, legs: [], error: 'invalid leg count' };
  }

  const legs: BcbpLeg[] = [];
  let base = FIRST_SEGMENT_OFFSET;
  for (let i = 0; i < Math.min(legCount, 4); i++) {
    const seg = readSegment(s, base);
    if (!seg) break;
    legs.push(seg.leg);
    // Without a readable conditional size we can't locate the next leg.
    if (!Number.isInteger(seg.conditionalSize)) break;
    base += SEGMENT_LEN + seg.conditionalSize;
  }

  if (legs.length === 0) return { ok: false, legs: [], error: 'no parseable legs' };
  return { ok: true, legs };
};

// Human-readable flight label, e.g. carrier 'AC' + number '834' -> 'AC834'.
export const formatFlightLabel = (leg: Pick<BcbpLeg, 'carrier' | 'flightNumber'>): string =>
  `${leg.carrier}${leg.flightNumber}`.trim();

const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const dateFromDayOfYear = (year: number, dayOfYear: number): Date | null => {
  if (dayOfYear < 1 || dayOfYear > 366) return null;
  if (dayOfYear === 366 && !isLeapYear(year)) return null;
  const d = new Date(Date.UTC(year, 0, 1));
  d.setUTCDate(dayOfYear);
  return d;
};

const toIsoDate = (d: Date): string => {
  const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

// Resolve a Julian day-of-year to a full ISO date (yyyy-mm-dd). BCBP carries no
// year, so we pick among {previous, current, next} year the date closest to
// `today`. A known `anchorYear` (e.g. from a .pkpass relevantDate) takes
// precedence. Leap years are handled (day 366 only valid in leap years).
// Returns null when the day-of-year is unreadable.
export const resolveFlightDate = (
  dayOfYear: number,
  opts: { today: Date; anchorYear?: number },
): string | null => {
  if (!Number.isInteger(dayOfYear) || dayOfYear < 1 || dayOfYear > 366) return null;
  const baseYear = opts.today.getUTCFullYear();
  const candidates =
    opts.anchorYear !== undefined ? [opts.anchorYear] : [baseYear - 1, baseYear, baseYear + 1];

  let best: Date | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const year of candidates) {
    const d = dateFromDayOfYear(year, dayOfYear);
    if (!d) continue;
    const diff = Math.abs(d.getTime() - opts.today.getTime());
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  return best ? toIsoDate(best) : null;
};

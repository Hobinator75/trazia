import { z } from 'zod';

import { ISO_DATE_RE, isValidIsoDateString } from '@/lib/dates/isoDate';

export const cabinClassEnum = z.enum(['economy', 'premium_economy', 'business', 'first']);
export type CabinClass = z.infer<typeof cabinClassEnum>;

export const trainClassEnum = z.enum(['second', 'first', 'sleeper']);
export type TrainClass = z.infer<typeof trainClassEnum>;

export const otherSubmodeEnum = z.enum(['walk', 'bike', 'other']);
export type OtherSubmode = z.infer<typeof otherSubmodeEnum>;

const optionalString = (max: number) => z.string().trim().max(max).optional();

// Shape AND calendar validity — the bare regex used to accept impossible
// dates like 2026-13-45, which then polluted sorting and year-in-review
// (audit B-13).
const isoDateField = z
  .string()
  .regex(ISO_DATE_RE, 'Datum erforderlich (YYYY-MM-DD)')
  .refine(isValidIsoDateString, { message: 'Ungültiges Datum' });

// Tags/companions arrays were unbounded (audit S-9); the per-item length
// is already capped by TagInput, this caps the count.
const MAX_LIST_ITEMS = 50;
const stringList = z.array(z.string().min(1).max(64)).max(MAX_LIST_ITEMS);

// Sanity bound for manually entered distances (audit B-14). Longest
// conceivable single journey (round-the-world flight legs) stays well
// under this.
export const MAX_DISTANCE_KM = 50_000;

export const flightFormSchema = z
  .object({
    fromLocationId: z.string().min(1, 'Bitte Abflugort wählen'),
    toLocationId: z.string().min(1, 'Bitte Zielort wählen'),
    date: isoDateField,
    startTimeLocal: optionalString(8),
    endTimeLocal: optionalString(8),
    operatorId: z.string().nullable().optional(),
    serviceNumber: optionalString(16),
    vehicleId: z.string().nullable().optional(),
    seatNumber: optionalString(8),
    cabinClass: cabinClassEnum.optional(),
    notes: optionalString(500),
    photoUri: optionalString(2048),
    companions: stringList,
    tags: stringList,
  })
  .refine((data) => data.fromLocationId !== data.toLocationId, {
    path: ['toLocationId'],
    message: 'Ziel muss sich vom Abflugort unterscheiden',
  });

export type FlightFormValues = z.infer<typeof flightFormSchema>;

export const trainFormSchema = z
  .object({
    fromLocationId: z.string().min(1, 'Bitte Abfahrtsbahnhof wählen'),
    toLocationId: z.string().min(1, 'Bitte Zielbahnhof wählen'),
    date: isoDateField,
    startTimeLocal: optionalString(8),
    endTimeLocal: optionalString(8),
    operatorId: z.string().nullable().optional(),
    serviceNumber: optionalString(16),
    vehicleId: z.string().nullable().optional(),
    seatNumber: optionalString(16),
    trainClass: trainClassEnum.optional(),
    notes: optionalString(500),
    photoUri: optionalString(2048),
    companions: stringList,
    tags: stringList,
  })
  .refine((data) => data.fromLocationId !== data.toLocationId, {
    path: ['toLocationId'],
    message: 'Ziel muss sich vom Abfahrtsbahnhof unterscheiden',
  });

export type TrainFormValues = z.infer<typeof trainFormSchema>;

export const otherFormSchema = z.object({
  submode: otherSubmodeEnum,
  fromText: z.string().trim().min(1, 'Startpunkt erforderlich').max(120),
  toText: z.string().trim().min(1, 'Ziel erforderlich').max(120),
  date: isoDateField,
  startTimeLocal: optionalString(8),
  endTimeLocal: optionalString(8),
  distanceKm: z
    .string()
    .trim()
    .max(16)
    .optional()
    .refine(
      (v) =>
        v === undefined || v.length === 0 || !Number.isNaN(Number.parseFloat(v.replace(',', '.'))),
      { message: 'Distanz muss eine Zahl sein' },
    )
    .refine(
      (v) => {
        if (v === undefined || v.length === 0) return true;
        const parsed = Number.parseFloat(v.replace(',', '.'));
        if (Number.isNaN(parsed)) return true; // covered by the rule above
        return parsed >= 0 && parsed <= MAX_DISTANCE_KM;
      },
      { message: `Distanz muss zwischen 0 und ${MAX_DISTANCE_KM} km liegen` },
    ),
  notes: optionalString(500),
  photoUri: optionalString(2048),
  tags: stringList,
});
// NOTE (audit B-12, deliberately NOT applied): unlike Flight/Train, "Other"
// journeys may legitimately start and end at the same place — circular
// hikes and bike loops ("Rundweg") are a core use case. The from ≠ to
// refine is therefore intentionally omitted here.

export type OtherFormValues = z.infer<typeof otherFormSchema>;

// Helper to coerce the optional distance string into a finite number or null.
export function parseDistanceInput(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim().replace(',', '.');
  if (trimmed.length === 0) return null;
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

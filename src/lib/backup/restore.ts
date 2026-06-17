import { sql } from 'drizzle-orm';

import {
  achievementUnlocks,
  journeyCompanions,
  journeyPhotos,
  journeyTags,
  journeys,
  locations,
  operators,
  tripJourneys,
  trips,
  vehicles,
} from '@/db/schema';
import type { DrizzleDb } from '@/db/types';
import { isValidIsoDateString } from '@/lib/dates/isoDate';
import { SNAPSHOT_VERSION, type DbSnapshot } from '@/lib/export/snapshot';

export type RestoreOk = {
  ok: true;
  counts: {
    locations: number;
    operators: number;
    vehicles: number;
    journeys: number;
    achievementUnlocks: number;
  };
};

export type RestoreFail =
  | { ok: false; reason: 'invalid-snapshot'; errors: string[] }
  | { ok: false; reason: 'transaction-failed'; message: string };

export interface SnapshotValidation {
  ok: boolean;
  errors: string[];
}

// SQLite caps bound variables per statement (historically 999; 32766 on
// modern builds). Drizzle compiles `.values([...])` into ONE multi-row INSERT
// with a variable per column per row, so a large restore (e.g. >~1200
// journeys at ~26 columns) overflows the cap and aborts the whole restore.
// Insert in batches sized to stay well under the conservative 999 limit so
// restores scale to arbitrarily large backups.
async function insertChunked<R extends object>(
  rows: R[],
  insert: (batch: R[]) => Promise<unknown>,
): Promise<void> {
  if (rows.length === 0) return;
  const colCount = Math.max(1, Object.keys(rows[0] as object).length);
  const batchSize = Math.max(1, Math.floor(900 / colCount));
  for (let i = 0; i < rows.length; i += batchSize) {
    await insert(rows.slice(i, i + batchSize));
  }
}

// Required (NOT NULL) columns per snapshot table. Mirrors the Drizzle
// schema's `.notNull()` declarations — keep in sync if schema changes.
// IDs and FKs are checked separately below; this catches things like
// a journey row missing `date` that would otherwise blow up halfway
// through the restore transaction.
const REQUIRED_FIELDS: Record<string, readonly string[]> = {
  locations: ['id', 'name', 'lat', 'lng', 'type'],
  operators: ['id', 'name', 'modes'],
  vehicles: ['id', 'mode'],
  journeys: ['id', 'mode', 'fromLocationId', 'toLocationId', 'date'],
  journeyCompanions: ['journeyId', 'companionName'],
  journeyTags: ['journeyId', 'tag'],
  journeyPhotos: ['id', 'journeyId', 'photoUri'],
  trips: ['id', 'name'],
  tripJourneys: ['tripId', 'journeyId'],
  achievementUnlocks: ['id', 'achievementId', 'unlockedAt'],
};

function checkRequiredFields(
  table: keyof typeof REQUIRED_FIELDS,
  rows: readonly Record<string, unknown>[],
  errors: string[],
): void {
  const required = REQUIRED_FIELDS[table] ?? [];
  rows.forEach((row, idx) => {
    for (const field of required) {
      const v = row[field];
      if (v === null || v === undefined) {
        errors.push(`${table} row ${idx} missing required field '${field}'`);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Type / enum / domain validation (audit S-2). The presence checks above
// only catch null/undefined — a snapshot with `lat: "north"`, a non-array
// `modes` or an out-of-enum `mode` used to pass and silently corrupt the
// loosely-typed SQLite DB. Each check below skips null/undefined (presence
// is handled separately, optional columns may legitimately be null).
// ---------------------------------------------------------------------------

const TRANSPORT_MODES = new Set(['flight', 'train', 'car', 'ship', 'walk', 'bike', 'other']);
const LOCATION_KINDS = new Set(['airport', 'train_station', 'port', 'address']);
const MAX_SANE_DISTANCE_KM = 100_000;

interface FieldRule {
  ok: (v: unknown) => boolean;
  expect: string;
}

const isString = (v: unknown): boolean => typeof v === 'string';
const isFiniteNumber = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v);
const isBoolean = (v: unknown): boolean => typeof v === 'boolean';
const isDateLike = (v: unknown): boolean =>
  v instanceof Date ? !Number.isNaN(v.getTime()) : false;

const stringRule: FieldRule = { ok: isString, expect: 'a string' };
const dateLikeRule: FieldRule = { ok: isDateLike, expect: 'a valid date' };

const TYPE_RULES: Record<string, Record<string, FieldRule>> = {
  locations: {
    id: stringRule,
    name: stringRule,
    lat: {
      ok: (v) => isFiniteNumber(v) && (v as number) >= -90 && (v as number) <= 90,
      expect: 'a finite number between -90 and 90',
    },
    lng: {
      ok: (v) => isFiniteNumber(v) && (v as number) >= -180 && (v as number) <= 180,
      expect: 'a finite number between -180 and 180',
    },
    type: { ok: (v) => isString(v) && LOCATION_KINDS.has(v as string), expect: 'a location kind' },
    isSystemSeed: { ok: isBoolean, expect: 'a boolean' },
  },
  operators: {
    id: stringRule,
    name: stringRule,
    modes: {
      ok: (v) => Array.isArray(v) && v.every((m) => TRANSPORT_MODES.has(m as string)),
      expect: 'an array of transport modes',
    },
  },
  vehicles: {
    id: stringRule,
    mode: {
      ok: (v) => isString(v) && TRANSPORT_MODES.has(v as string),
      expect: 'a transport mode',
    },
  },
  journeys: {
    id: stringRule,
    mode: {
      ok: (v) => isString(v) && TRANSPORT_MODES.has(v as string),
      expect: 'a transport mode',
    },
    fromLocationId: stringRule,
    toLocationId: stringRule,
    date: {
      ok: (v) => isString(v) && isValidIsoDateString(v as string),
      expect: 'a valid YYYY-MM-DD date',
    },
    distanceKm: {
      ok: (v) => isFiniteNumber(v) && (v as number) >= 0 && (v as number) <= MAX_SANE_DISTANCE_KM,
      expect: `a finite number between 0 and ${MAX_SANE_DISTANCE_KM}`,
    },
    durationMinutes: {
      ok: (v) => isFiniteNumber(v) && Number.isInteger(v) && (v as number) >= 0,
      expect: 'a non-negative integer',
    },
    rating: {
      ok: (v) =>
        isFiniteNumber(v) && Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 5,
      expect: 'an integer between 0 and 5',
    },
    notes: stringRule,
    isManualEntry: { ok: isBoolean, expect: 'a boolean' },
  },
  journeyCompanions: {
    journeyId: stringRule,
    companionName: stringRule,
  },
  journeyTags: {
    journeyId: stringRule,
    tag: stringRule,
  },
  journeyPhotos: {
    id: stringRule,
    journeyId: stringRule,
    photoUri: stringRule,
  },
  trips: {
    id: stringRule,
    name: stringRule,
  },
  tripJourneys: {
    tripId: stringRule,
    journeyId: stringRule,
  },
  achievementUnlocks: {
    id: stringRule,
    achievementId: stringRule,
    unlockedAt: dateLikeRule,
  },
};

function checkFieldTypes(
  table: keyof typeof TYPE_RULES,
  rows: readonly Record<string, unknown>[],
  errors: string[],
): void {
  const rules = TYPE_RULES[table] ?? {};
  rows.forEach((row, idx) => {
    for (const [field, rule] of Object.entries(rules)) {
      const v = row[field];
      if (v === null || v === undefined) continue;
      if (!rule.ok(v)) {
        errors.push(`${table} row ${idx} field '${field}' must be ${rule.expect}`);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Date revival. `writeBackupFile` serialises Date columns to ISO strings
// (JSON has no Date type), but `restoreFromBackup` used to JSON.parse and
// hand the strings straight to Drizzle's timestamp-mode columns — which
// expect Date instances. Restoring an exported file therefore failed in
// the insert phase. This pass converts ISO strings / epoch numbers back
// to Date for every timestamp column before validation runs.
// ---------------------------------------------------------------------------

const DATE_FIELDS = ['createdAt', 'updatedAt', 'unlockedAt'] as const;

function reviveDate(v: unknown): unknown {
  if (v instanceof Date) return v;
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return v;
}

export function coerceSnapshotDates(snapshot: DbSnapshot): DbSnapshot {
  const coerceRows = <T>(rows: readonly T[]): T[] =>
    rows.map((row) => {
      const out = { ...(row as Record<string, unknown>) };
      for (const field of DATE_FIELDS) {
        if (field in out) out[field] = reviveDate(out[field]);
      }
      return out as T;
    });

  return {
    ...snapshot,
    locations: coerceRows(snapshot.locations),
    operators: coerceRows(snapshot.operators),
    vehicles: coerceRows(snapshot.vehicles),
    journeys: coerceRows(snapshot.journeys),
    journeyCompanions: coerceRows(snapshot.journeyCompanions),
    journeyTags: coerceRows(snapshot.journeyTags),
    journeyPhotos: coerceRows(snapshot.journeyPhotos),
    trips: coerceRows(snapshot.trips),
    tripJourneys: coerceRows(snapshot.tripJourneys),
    achievementUnlocks: coerceRows(snapshot.achievementUnlocks),
  };
}

// Sanity-check the snapshot before we touch the live DB. The checks
// cover version, shape, duplicate primary keys, every foreign-key
// reference (incl. self-refs and triggering-journey links), and
// per-table NOT NULL columns. A failed snapshot bails out before the
// destructive phase, so the user's data survives a malformed file.
export function validateSnapshot(snapshot: unknown): SnapshotValidation {
  const errors: string[] = [];

  if (typeof snapshot !== 'object' || snapshot === null) {
    return { ok: false, errors: ['Snapshot is not an object'] };
  }
  const s = snapshot as Partial<DbSnapshot>;

  if (s.version !== SNAPSHOT_VERSION) {
    errors.push(`Unsupported snapshot version: ${String(s.version)}`);
  }

  const arrays: (keyof DbSnapshot)[] = [
    'locations',
    'operators',
    'vehicles',
    'journeys',
    'journeyCompanions',
    'journeyTags',
    'journeyPhotos',
    'trips',
    'tripJourneys',
    'achievementUnlocks',
  ];
  for (const key of arrays) {
    if (!Array.isArray(s[key])) errors.push(`Missing or non-array field: ${key}`);
  }
  if (errors.length > 0) return { ok: false, errors };

  const snap = s as DbSnapshot;

  checkRequiredFields('locations', snap.locations as Record<string, unknown>[], errors);
  checkRequiredFields('operators', snap.operators as Record<string, unknown>[], errors);
  checkRequiredFields('vehicles', snap.vehicles as Record<string, unknown>[], errors);
  checkRequiredFields('journeys', snap.journeys as Record<string, unknown>[], errors);
  checkRequiredFields(
    'journeyCompanions',
    snap.journeyCompanions as Record<string, unknown>[],
    errors,
  );
  checkRequiredFields('journeyTags', snap.journeyTags as Record<string, unknown>[], errors);
  checkRequiredFields('journeyPhotos', snap.journeyPhotos as Record<string, unknown>[], errors);
  checkRequiredFields('trips', snap.trips as Record<string, unknown>[], errors);
  checkRequiredFields('tripJourneys', snap.tripJourneys as Record<string, unknown>[], errors);
  checkRequiredFields(
    'achievementUnlocks',
    snap.achievementUnlocks as Record<string, unknown>[],
    errors,
  );

  checkFieldTypes('locations', snap.locations as Record<string, unknown>[], errors);
  checkFieldTypes('operators', snap.operators as Record<string, unknown>[], errors);
  checkFieldTypes('vehicles', snap.vehicles as Record<string, unknown>[], errors);
  checkFieldTypes('journeys', snap.journeys as Record<string, unknown>[], errors);
  checkFieldTypes('journeyCompanions', snap.journeyCompanions as Record<string, unknown>[], errors);
  checkFieldTypes('journeyTags', snap.journeyTags as Record<string, unknown>[], errors);
  checkFieldTypes('journeyPhotos', snap.journeyPhotos as Record<string, unknown>[], errors);
  checkFieldTypes('trips', snap.trips as Record<string, unknown>[], errors);
  checkFieldTypes('tripJourneys', snap.tripJourneys as Record<string, unknown>[], errors);
  checkFieldTypes(
    'achievementUnlocks',
    snap.achievementUnlocks as Record<string, unknown>[],
    errors,
  );

  // Bail before FK checks if any required ID is missing or mistyped — the
  // FK loops below assume `j.id`, `t.id` etc. are usable strings.
  if (errors.length > 0) return { ok: false, errors };

  const locationIds = new Set(snap.locations.map((l) => l.id));
  const operatorIds = new Set(snap.operators.map((o) => o.id));
  const vehicleIds = new Set(snap.vehicles.map((v) => v.id));
  const journeyIds = new Set(snap.journeys.map((j) => j.id));
  const tripIds = new Set(snap.trips.map((t) => t.id));

  if (locationIds.size !== snap.locations.length) {
    errors.push('Duplicate location IDs in snapshot');
  }
  if (operatorIds.size !== snap.operators.length) {
    errors.push('Duplicate operator IDs in snapshot');
  }
  if (vehicleIds.size !== snap.vehicles.length) {
    errors.push('Duplicate vehicle IDs in snapshot');
  }
  if (journeyIds.size !== snap.journeys.length) {
    errors.push('Duplicate journey IDs in snapshot');
  }

  for (const j of snap.journeys) {
    if (!locationIds.has(j.fromLocationId)) {
      errors.push(`journey ${j.id} references missing fromLocation ${j.fromLocationId}`);
    }
    if (!locationIds.has(j.toLocationId)) {
      errors.push(`journey ${j.id} references missing toLocation ${j.toLocationId}`);
    }
    if (j.operatorId && !operatorIds.has(j.operatorId)) {
      errors.push(`journey ${j.id} references missing operator ${j.operatorId}`);
    }
    if (j.vehicleId && !vehicleIds.has(j.vehicleId)) {
      errors.push(`journey ${j.id} references missing vehicle ${j.vehicleId}`);
    }
    if (j.parentJourneyId) {
      if (j.parentJourneyId === j.id) {
        errors.push(`journey ${j.id} parentJourneyId points at itself`);
      } else if (!journeyIds.has(j.parentJourneyId)) {
        errors.push(`journey ${j.id} references missing parentJourney ${j.parentJourneyId}`);
      }
    }
  }

  for (const tj of snap.tripJourneys) {
    if (!tripIds.has(tj.tripId)) errors.push(`trip_journey references missing trip ${tj.tripId}`);
    if (!journeyIds.has(tj.journeyId)) {
      errors.push(`trip_journey references missing journey ${tj.journeyId}`);
    }
  }
  for (const jc of snap.journeyCompanions) {
    if (!journeyIds.has(jc.journeyId)) {
      errors.push(`journey_companion references missing journey ${jc.journeyId}`);
    }
  }
  for (const jt of snap.journeyTags) {
    if (!journeyIds.has(jt.journeyId)) {
      errors.push(`journey_tag references missing journey ${jt.journeyId}`);
    }
  }
  for (const jp of snap.journeyPhotos) {
    if (!journeyIds.has(jp.journeyId)) {
      errors.push(`journey_photo references missing journey ${jp.journeyId}`);
    }
  }
  for (const au of snap.achievementUnlocks) {
    // triggeringJourneyId is nullable — imported / seeded unlocks may
    // legitimately have no source journey. Only validate when present.
    if (au.triggeringJourneyId && !journeyIds.has(au.triggeringJourneyId)) {
      errors.push(
        `achievement_unlock ${au.id} references missing triggeringJourney ${au.triggeringJourneyId}`,
      );
    }
  }

  return { ok: errors.length === 0, errors };
}

// Wipe + replay the snapshot inside one SQLite transaction. Drizzle's
// expo-sqlite driver doesn't support the `db.transaction(fn)` helper
// reliably across versions, so we drive BEGIN / COMMIT / ROLLBACK
// manually. Either everything from the snapshot lands, or nothing
// changes — even if an INSERT mid-stream throws (broken FK, duplicate
// key, disk pressure).
export async function restoreFromSnapshot(
  db: DrizzleDb,
  rawSnapshot: DbSnapshot,
): Promise<RestoreOk | RestoreFail> {
  // Revive serialized timestamps first so (a) validation can check them as
  // Dates and (b) Drizzle's timestamp-mode columns receive Date instances.
  const snapshot = coerceSnapshotDates(rawSnapshot);
  const validation = validateSnapshot(snapshot);
  if (!validation.ok) {
    return { ok: false, reason: 'invalid-snapshot', errors: validation.errors };
  }

  await db.run(sql.raw('BEGIN TRANSACTION'));
  try {
    // Order matters: child tables first (so foreign-key cascades stay
    // sensible), then parents. Insert in reverse: parents first.
    await db.delete(journeyPhotos);
    await db.delete(journeyTags);
    await db.delete(journeyCompanions);
    await db.delete(tripJourneys);
    await db.delete(trips);
    await db.delete(achievementUnlocks);
    await db.delete(journeys);
    await db.delete(operators);
    await db.delete(vehicles);
    await db.delete(locations);

    await insertChunked(snapshot.locations, (b) => db.insert(locations).values(b));
    await insertChunked(snapshot.operators, (b) => db.insert(operators).values(b));
    await insertChunked(snapshot.vehicles, (b) => db.insert(vehicles).values(b));
    await insertChunked(snapshot.journeys, (b) => db.insert(journeys).values(b));
    await insertChunked(snapshot.journeyCompanions, (b) => db.insert(journeyCompanions).values(b));
    await insertChunked(snapshot.journeyTags, (b) => db.insert(journeyTags).values(b));
    await insertChunked(snapshot.journeyPhotos, (b) => db.insert(journeyPhotos).values(b));
    await insertChunked(snapshot.trips, (b) => db.insert(trips).values(b));
    await insertChunked(snapshot.tripJourneys, (b) => db.insert(tripJourneys).values(b));
    await insertChunked(snapshot.achievementUnlocks, (b) =>
      db.insert(achievementUnlocks).values(b),
    );

    await db.run(sql.raw('COMMIT'));
    return {
      ok: true,
      counts: {
        locations: snapshot.locations.length,
        operators: snapshot.operators.length,
        vehicles: snapshot.vehicles.length,
        journeys: snapshot.journeys.length,
        achievementUnlocks: snapshot.achievementUnlocks.length,
      },
    };
  } catch (err) {
    try {
      await db.run(sql.raw('ROLLBACK'));
    } catch {
      // best-effort: even if ROLLBACK fails (already-aborted tx), the
      // outer error is the one that matters to the caller.
    }
    return {
      ok: false,
      reason: 'transaction-failed',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

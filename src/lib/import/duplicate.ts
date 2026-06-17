// Pure duplicate detection for imported flights. A boarding-pass import is a
// likely duplicate of an existing journey when, on the same date, it shares the
// flight number OR the exact route (from + to). Kept native-free and tested;
// the import screen supplies the existing journeys from the DB.

export interface FlightCandidate {
  date: string; // yyyy-mm-dd
  fromLocationId?: string;
  toLocationId?: string;
  serviceNumber?: string; // e.g. '834'
  operatorId?: string; // resolved carrier, when the IATA code matched the dataset
}

export interface ExistingFlight {
  id: string;
  mode: string;
  date: string;
  fromLocationId: string;
  toLocationId: string;
  serviceNumber?: string | null;
  operatorId?: string | null;
}

// Reduce a flight number to its significant digits so '834', 'AC834' and
// 'LH 0834' all compare equal. Returns '' when there are no digits.
const numericKey = (s: string | null | undefined): string =>
  (s ?? '').replace(/\D/g, '').replace(/^0+/, '');

export const isSameFlight = (existing: ExistingFlight, candidate: FlightCandidate): boolean => {
  if (existing.mode !== 'flight' || existing.date !== candidate.date) return false;

  // Same flight number is only a duplicate signal when the carriers match —
  // LH 400 and UA 400 on the same day are different flights, not a re-import.
  // When either side's carrier is unknown (IATA code not in the dataset) we
  // can't distinguish, so we fall back to number-only matching to stay safe.
  const carriersConflict =
    !!candidate.operatorId && !!existing.operatorId && candidate.operatorId !== existing.operatorId;
  const candNumber = numericKey(candidate.serviceNumber);
  const sameNumber =
    candNumber !== '' && numericKey(existing.serviceNumber) === candNumber && !carriersConflict;

  const sameRoute =
    !!candidate.fromLocationId &&
    !!candidate.toLocationId &&
    existing.fromLocationId === candidate.fromLocationId &&
    existing.toLocationId === candidate.toLocationId;

  return sameNumber || sameRoute;
};

export const findFlightDuplicate = (
  existing: ExistingFlight[],
  candidate: FlightCandidate,
): ExistingFlight | undefined => existing.find((e) => isSameFlight(e, candidate));

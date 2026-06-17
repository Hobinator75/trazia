import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { db } from '@/db/client';
import { listJourneys } from '@/db/repositories/journey.repository';
import { getLocationByIata } from '@/db/repositories/location.repository';
import { getOperatorByCode } from '@/db/repositories/operator.repository';
import type { Location, Operator } from '@/db/schema';
import { useSnackbarStore } from '@/stores/snackbarStore';

import { resolveFlightDate, type BcbpLeg } from './bcbp';
import { findFlightDuplicate } from './duplicate';

// Labels mirror FlightForm's renderLocationLabel / renderOperatorLabel so the
// prefilled select buttons read identically to manual selection.
const locationLabel = (loc: Location): string => [loc.iata, loc.name].filter(Boolean).join(' · ');
const operatorLabel = (op: Operator): string => `${op.code ?? '—'} · ${op.name}`;

// Glue between the pure BCBP parser and the AddJourney flow: resolve a leg's
// IATA codes + carrier against the local dataset, warn on duplicates, then open
// the flight form pre-filled via route params. Native (DB/router) — the
// testable pieces (date + duplicate logic) live in pure modules.
export function useBoardingPassImport() {
  const router = useRouter();
  const { t } = useTranslation();
  const showSnackbar = useSnackbarStore((s) => s.show);

  const importLeg = async (leg: BcbpLeg, anchorYear?: number): Promise<void> => {
    const date = resolveFlightDate(leg.dayOfYear, { today: new Date(), anchorYear }) ?? undefined;

    const [from, to, operator] = await Promise.all([
      getLocationByIata(db, leg.from).catch(() => undefined),
      getLocationByIata(db, leg.to).catch(() => undefined),
      leg.carrier
        ? getOperatorByCode(db, leg.carrier).catch(() => undefined)
        : Promise.resolve(undefined),
    ]);

    // IATA codes we couldn't resolve get left blank in the form, with a hint.
    const missing = [from ? null : leg.from, to ? null : leg.to].filter(Boolean) as string[];
    if (missing.length > 0) {
      showSnackbar(t('import.airport_not_found', { codes: missing.join(', ') }), {
        variant: 'info',
      });
    }

    const params: Record<string, string> = {};
    if (from) {
      params.fromLocationId = from.id;
      params.fromLabel = locationLabel(from);
    }
    if (to) {
      params.toLocationId = to.id;
      params.toLabel = locationLabel(to);
    }
    if (operator) {
      params.operatorId = operator.id;
      params.operatorLabel = operatorLabel(operator);
    }
    if (date) params.date = date;
    if (leg.flightNumber) params.serviceNumber = leg.flightNumber;
    if (leg.seat) params.seatNumber = leg.seat;

    const openForm = (): void => router.replace({ pathname: '/journeys/add', params });

    const existing = await listJourneys(db).catch(() => []);
    const duplicate = findFlightDuplicate(existing, {
      date: date ?? '',
      fromLocationId: from?.id,
      toLocationId: to?.id,
      serviceNumber: leg.flightNumber,
      ...(operator ? { operatorId: operator.id } : {}),
    });

    if (duplicate) {
      Alert.alert(t('import.dup_title'), t('import.dup_body'), [
        { text: t('import.dup_cancel'), style: 'cancel' },
        { text: t('import.dup_confirm'), onPress: openForm },
      ]);
      return;
    }
    openForm();
  };

  return { importLeg };
}

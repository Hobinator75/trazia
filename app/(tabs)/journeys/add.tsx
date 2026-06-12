import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FlightForm, type FlightPrefill } from '@/components/domain/AddJourney/FlightForm';
import { OtherForm } from '@/components/domain/AddJourney/OtherForm';
import { TrainForm } from '@/components/domain/AddJourney/TrainForm';
import { type AddJourneyMode, ModePicker, MODES } from '@/components/domain/ModePicker';
import { FEATURE_FLAGS } from '@/config/featureFlags';
import { trackModeLockedTapped } from '@/lib/observability/analytics';
import { useSnackbarStore } from '@/stores/snackbarStore';

const firstParam = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;

export default function AddJourneyScreen() {
  const params = useLocalSearchParams<{
    fromLocationId?: string;
    fromLabel?: string;
    toLocationId?: string;
    toLabel?: string;
    operatorId?: string;
    operatorLabel?: string;
    date?: string;
    serviceNumber?: string;
    seatNumber?: string;
  }>();

  // A boarding-pass import navigates here with these params; force the flight
  // form and pre-fill it. Built once from the initial params.
  const [prefill] = useState<FlightPrefill | undefined>(() => {
    const date = firstParam(params.date);
    const fromLocationId = firstParam(params.fromLocationId);
    const toLocationId = firstParam(params.toLocationId);
    const serviceNumber = firstParam(params.serviceNumber);
    if (!date && !fromLocationId && !toLocationId && !serviceNumber) return undefined;
    return {
      fromLocationId,
      fromLabel: firstParam(params.fromLabel),
      toLocationId,
      toLabel: firstParam(params.toLabel),
      operatorId: firstParam(params.operatorId),
      operatorLabel: firstParam(params.operatorLabel),
      date,
      serviceNumber,
      seatNumber: firstParam(params.seatNumber),
    };
  });

  const [mode, setMode] = useState<AddJourneyMode>('flight');
  const { t } = useTranslation();
  const showSnackbar = useSnackbarStore((s) => s.show);

  const onLockedTap = (locked: AddJourneyMode) => {
    const def = MODES.find((m) => m.value === locked);
    const label = def?.labelKey ? t(def.labelKey) : t('journey.mode');
    showSnackbar(t('journey.mode_locked_toast', { label }), { variant: 'info' });
    void trackModeLockedTapped(locked);
  };

  const renderForm = () => {
    if (mode === 'flight') return <FlightForm prefill={prefill} />;
    if (mode === 'train') {
      // Defensive: the ModePicker doesn't allow selecting train when
      // the flag is off (it's locked), but render the FlightForm as a
      // safe fallback rather than crashing if the state somehow lands
      // here (deep link, stale state from a previous build).
      return FEATURE_FLAGS.PHASE_2_TRAIN_VISIBLE ? <TrainForm /> : <FlightForm />;
    }
    return <OtherForm />;
  };

  return (
    <View className="flex-1 bg-background-light dark:bg-background-dark">
      <View className="border-b border-border-light dark:border-border-dark">
        <ModePicker value={mode} onChange={setMode} onLockedTap={onLockedTap} />
      </View>
      {renderForm()}
    </View>
  );
}

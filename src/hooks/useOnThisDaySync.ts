import { useEffect } from 'react';
import { AppState } from 'react-native';

import { syncOnThisDay } from '@/lib/notifications/scheduler';

// Reconcile the local "on-this-day" reminders whenever the app becomes
// active (and once on mount). This is what makes edits/deletes/new journeys
// take effect and rolls the look-ahead window forward — there is no server or
// background fetch, so a sync only happens while the app is open. Gated on
// `ready` so we don't query the DB before migrations have run.
export function useOnThisDaySync(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    void syncOnThisDay();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncOnThisDay();
    });
    return () => sub.remove();
  }, [ready]);
}

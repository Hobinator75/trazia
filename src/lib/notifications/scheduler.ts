// Thin device-side layer around the pure `computeOnThisDayNotifications`
// core. Reads the user setting + OS permission, reconciles the scheduled
// "on-this-day" notifications, and is the single place that talks to
// expo-notifications. expo-notifications is imported lazily so vitest (node)
// and Expo Go / web — where the native module is absent — don't crash on
// import; this module therefore has no test coverage and is verified on
// device (see the __DEV__ test button in Settings).

import { db } from '@/db/client';
import { listJourneysWithRefs, type JourneyWithRefs } from '@/db/repositories/journey.repository';
import i18n from '@/i18n/config';
import { useSettingsStore } from '@/stores/settings.store';

import { computeOnThisDayNotifications, type OnThisDayJourney, type OnThisDayStrings } from './onThisDay';

type NotificationsApi = typeof import('expo-notifications');

// Tag every notification we own so cancel/reschedule only ever touches our
// own pending notifications and never clobbers anything scheduled elsewhere.
const CATEGORY = 'on-this-day';
// How far ahead we look. Anniversaries beyond this only get scheduled once
// the app is next opened inside the window (documented limitation: with no
// server/background-fetch, far-future anniversaries are scheduled lazily).
const WINDOW_DAYS = 45;

let cached: NotificationsApi | null = null;
let handlerInstalled = false;

async function loadNotifications(): Promise<NotificationsApi | null> {
  if (cached) return cached;
  try {
    const mod = await import('expo-notifications');
    if (!handlerInstalled) {
      // Show the reminder even if it fires while the app is foregrounded.
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      handlerInstalled = true;
    }
    cached = mod;
    return mod;
  } catch {
    return null;
  }
}

function destinationOf(j: JourneyWithRefs): string {
  return j.toLocation?.city ?? j.toLocation?.name ?? j.toLocation?.country ?? '—';
}

function strings(): OnThisDayStrings {
  return {
    title: i18n.t('notifications.on_this_day.title'),
    entryLine: (yearsAgo, destination) =>
      i18n.t('notifications.on_this_day.entry', { count: yearsAgo, destination }),
  };
}

async function isGranted(N: NotificationsApi): Promise<boolean> {
  const perm = await N.getPermissionsAsync();
  return perm.granted;
}

/** Cancel only the notifications this feature owns; leave everything else. */
export async function cancelOnThisDay(): Promise<void> {
  const N = await loadNotifications();
  if (!N) return;
  const scheduled = await N.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => (n.content?.data as { category?: string } | undefined)?.category === CATEGORY)
      .map((n) => N.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/**
 * Reconcile the scheduled "on-this-day" reminders with the current journeys,
 * setting, and permission. Safe to call repeatedly (it cancels ours and
 * re-schedules). When the feature is off or permission is missing it just
 * clears ours and returns. Best-effort: never throws.
 */
export async function syncOnThisDay(now: Date = new Date()): Promise<void> {
  const N = await loadNotifications();
  if (!N) return;
  try {
    const enabled = useSettingsStore.getState().notificationsEnabled;
    if (!enabled || !(await isGranted(N))) {
      await cancelOnThisDay();
      return;
    }
    await cancelOnThisDay();
    const journeys = await listJourneysWithRefs(db);
    const input: OnThisDayJourney[] = journeys.map((j) => ({
      id: j.id,
      date: j.date,
      destination: destinationOf(j),
    }));
    const notifs = computeOnThisDayNotifications(input, now, WINDOW_DAYS, strings());
    for (const notif of notifs) {
      await N.scheduleNotificationAsync({
        content: {
          title: notif.title,
          body: notif.body,
          data: { category: CATEGORY, dateKey: notif.dateKey },
        },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: notif.triggerAt },
      });
    }
  } catch {
    // Scheduling is best-effort; a failure must not break a foreground sync.
  }
}

/**
 * Ask for notification permission (only prompts when it still can). Returns
 * whether the feature is now permitted. Used by the onboarding step and the
 * Settings toggle.
 */
export async function requestOnThisDayPermission(): Promise<boolean> {
  const N = await loadNotifications();
  if (!N) return false;
  let perm = await N.getPermissionsAsync();
  if (!perm.granted && perm.canAskAgain) {
    perm = await N.requestPermissionsAsync();
  }
  return perm.granted;
}

/**
 * DEV-only: fire a sample throwback in 5 seconds so the notification UX can be
 * verified on a device without waiting for a real anniversary. Uses a simple
 * TIME_INTERVAL trigger — verifies delivery only. Returns false if
 * notifications are unavailable or not permitted.
 */
export async function scheduleTestOnThisDay(): Promise<boolean> {
  const N = await loadNotifications();
  if (!N) return false;
  if (!(await isGranted(N))) return false;
  const s = strings();
  await N.scheduleNotificationAsync({
    content: {
      title: s.title,
      body: s.entryLine(1, 'Lissabon'),
      data: { category: CATEGORY, test: true },
    },
    trigger: { type: N.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, repeats: false },
  });
  return true;
}

function toIsoDate(d: Date): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * DEV-only: exercise the *real* pipeline end-to-end. Builds a synthetic
 * one-year-ago trip, runs it through `computeOnThisDayNotifications` (real
 * grouping + "N years ago" body), then schedules the resulting notification
 * with a real DATE trigger ~60s out — instead of the production 09:00 time —
 * so the Notif → DATE-trigger → on-device firing path itself is verified, not
 * just delivery. Returns false if notifications are unavailable/not permitted.
 */
export async function scheduleTestOnThisDayViaDateTrigger(): Promise<boolean> {
  const N = await loadNotifications();
  if (!N) return false;
  if (!(await isGranted(N))) return false;

  const realNow = new Date();
  // Compute against the start of today so the core's 09:00 trigger isn't
  // dropped as "already passed" when this runs in the afternoon.
  const computeNow = new Date(realNow.getFullYear(), realNow.getMonth(), realNow.getDate());
  const anniversaryTrip: OnThisDayJourney = {
    id: 'dev-date-test',
    date: toIsoDate(new Date(realNow.getFullYear() - 1, realNow.getMonth(), realNow.getDate())),
    destination: 'Lissabon',
  };

  const [notif] = computeOnThisDayNotifications([anniversaryTrip], computeNow, 1, strings());
  if (!notif) return false;

  const fireAt = new Date(realNow.getTime() + 60_000);
  await N.scheduleNotificationAsync({
    content: {
      title: notif.title,
      body: notif.body,
      data: { category: CATEGORY, dateKey: notif.dateKey, test: true },
    },
    // The real production trigger type — only the date is brought forward.
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: fireAt },
  });
  return true;
}

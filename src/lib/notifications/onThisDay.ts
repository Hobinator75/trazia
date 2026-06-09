// Pure, dependency-free core of the local "On this day" travel-throwback
// feature. Given the user's journeys and a reference instant, it works out
// which past-trip anniversaries fall inside an upcoming window and produces
// one notification per calendar day (anniversaries on the same day are
// merged). No I/O, no React, no expo — so it is fully unit testable; the
// localized strings are injected so this stays free of i18n too.

export interface OnThisDayJourney {
  id: string;
  /** ISO calendar date, 'YYYY-MM-DD'. */
  date: string;
  /** Display label for the destination/title shown in the notification body. */
  destination: string;
}

export interface OnThisDayEntry {
  journeyId: string;
  destination: string;
  yearsAgo: number;
}

export interface ScheduledNotif {
  /** Local anniversary calendar day, 'YYYY-MM-DD'. Doubles as the group key. */
  dateKey: string;
  /** One-shot fire time: 09:00 local on the anniversary day. */
  triggerAt: Date;
  title: string;
  body: string;
  entries: OnThisDayEntry[];
}

export interface OnThisDayStrings {
  /** Notification title, e.g. "An diesem Tag". */
  title: string;
  /** One body line per anniversary, e.g. "Vor 1 Jahr: Lissabon" (plural-aware). */
  entryLine: (yearsAgo: number, destination: string) => string;
}

/** Local hour the reminder fires at. */
export const ON_THIS_DAY_HOUR = 9;
/**
 * Hard cap on scheduled notifications. Well under iOS's 64-pending limit so
 * the feature never starves other (future) notifications, and we never lean
 * on per-journey `repeats` which would blow that budget for frequent
 * travellers.
 */
export const ON_THIS_DAY_MAX = 30;

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function dateKeyOf(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Builds the set of "On this day" notifications to schedule.
 *
 * @param journeys past trips (only `date` + `destination` are used)
 * @param now reference instant ("today")
 * @param windowDays how far ahead to look; an anniversary is included when it
 *   lands in [today, today + windowDays] (inclusive)
 * @param strings injected localized title + per-entry line formatter
 *
 * Rules: anniversary = same month/day as the trip. Only anniversaries at
 * least 1 year out are kept (a trip from this year is skipped). Anniversaries
 * on the same calendar day are merged into one notification. Fires 09:00
 * local, one-shot. Capped at {@link ON_THIS_DAY_MAX}, soonest first.
 */
export function computeOnThisDayNotifications(
  journeys: OnThisDayJourney[],
  now: Date,
  windowDays: number,
  strings: OnThisDayStrings,
): ScheduledNotif[] {
  const today = startOfDay(now);
  const windowEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + windowDays);

  const byDay = new Map<string, { triggerAt: Date; entries: OnThisDayEntry[] }>();

  for (const j of journeys) {
    const m = DATE_RE.exec(j.date);
    if (!m) continue;
    const year = Number(m[1]);
    const month = Number(m[2]); // 1-12
    const day = Number(m[3]);

    // Next anniversary that is today or later.
    let anniv = startOfDay(new Date(today.getFullYear(), month - 1, day));
    if (anniv.getTime() < today.getTime()) {
      anniv = startOfDay(new Date(today.getFullYear() + 1, month - 1, day));
    }

    const yearsAgo = anniv.getFullYear() - year;
    if (yearsAgo < 1) continue; // trip < 1 year old → no throwback yet
    if (anniv.getTime() > windowEnd.getTime()) continue; // outside the window

    const triggerAt = new Date(
      anniv.getFullYear(),
      anniv.getMonth(),
      anniv.getDate(),
      ON_THIS_DAY_HOUR,
    );
    if (triggerAt.getTime() <= now.getTime()) continue; // 09:00 already passed today

    const key = dateKeyOf(anniv);
    const slot = byDay.get(key) ?? { triggerAt, entries: [] };
    slot.entries.push({ journeyId: j.id, destination: j.destination, yearsAgo });
    byDay.set(key, slot);
  }

  const notifs: ScheduledNotif[] = [];
  for (const [dateKey, slot] of byDay) {
    const entries = slot.entries
      .slice()
      .sort((a, b) => a.yearsAgo - b.yearsAgo || a.destination.localeCompare(b.destination));
    const body = entries.map((e) => strings.entryLine(e.yearsAgo, e.destination)).join('\n');
    notifs.push({ dateKey, triggerAt: slot.triggerAt, title: strings.title, body, entries });
  }

  notifs.sort((a, b) => a.triggerAt.getTime() - b.triggerAt.getTime());
  return notifs.slice(0, ON_THIS_DAY_MAX);
}

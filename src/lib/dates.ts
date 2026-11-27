import { Temporal as PolyfillTemporal } from 'temporal-polyfill';

function getTemporal(): typeof PolyfillTemporal {
  const globalObj = globalThis as typeof globalThis & {
    Temporal?: typeof PolyfillTemporal;
  };
  if (typeof globalObj.Temporal !== 'undefined') {
    return globalObj.Temporal;
  }
  return PolyfillTemporal;
}

/** Returns today's calendar date (YYYY-MM-DD) without timezone drift. */
export function getTodayPlainDate(): string {
  return getTemporal().Now.plainDateISO().toString();
}

/** Validates and normalizes an ISO YYYY-MM-DD date string via Temporal.PlainDate. */
export function normalizePlainDate(dateStr: string): string {
  return getTemporal().PlainDate.from(dateStr).toString();
}

/** Compares two YYYY-MM-DD dates: negative if a < b, 0 if equal, positive if a > b. */
export function comparePlainDates(a: string, b: string): number {
  const T = getTemporal();
  return T.PlainDate.compare(T.PlainDate.from(a), T.PlainDate.from(b));
}

/** Adds days to a YYYY-MM-DD calendar date. */
export function addDaysPlainDate(dateStr: string, days: number): string {
  const T = getTemporal();
  return T.PlainDate.from(dateStr).add({ days }).toString();
}

/** Difference in whole calendar days: target - reference. */
export function diffDaysPlainDate(target: string, reference: string): number {
  const T = getTemporal();
  const d1 = T.PlainDate.from(reference);
  const d2 = T.PlainDate.from(target);
  return d1.until(d2, { largestUnit: 'day' }).days;
}

/** Formats YYYY-MM-DD as a compact readable date (e.g. "26 Nov 2026") without TZ shift. */
export function formatPlainDate(dateStr: string): string {
  const T = getTemporal();
  const d = T.PlainDate.from(dateStr);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${String(d.day).padStart(2, '0')} ${months[d.month - 1]} ${d.year}`;
}

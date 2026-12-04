/** Date helpers for the simulator. UTC only, so a night never shifts with the machine's timezone. */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string | null): value is string {
  return !!value && ISO_DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** The nights of a stay: check in date up to, but not including, check out date. */
export function nightsBetween(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  for (let t = Date.parse(`${checkIn}T00:00:00Z`); t < end; t += 24 * 60 * 60 * 1000) {
    nights.push(new Date(t).toISOString().slice(0, 10));
  }
  return nights;
}

/** Friday and Saturday nights are weekend nights. */
export function isWeekendNight(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 5 || day === 6;
}

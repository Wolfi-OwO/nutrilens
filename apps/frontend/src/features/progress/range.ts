export const RANGE_OPTIONS: RangeValue[] = ['week', 'month', 'all'];

// No server-side date-range query exists on either hook (both fetch full
// history in one shot — see use-meal-logs.ts / use-weight-entries.ts), so
// "all time" buckets calories/macros against a bounded window instead of an
// actually-unbounded one; a multi-year account would otherwise render
// thousands of empty day-buckets for no benefit.
// ponytail: fixed cap, revisit with server-side date-range querying if a
// real account's history ever meaningfully exceeds it.
export const ALL_TIME_WINDOW_DAYS = 90;

export const RANGE_DAYS: Record<RangeValue, number> = {
    week: 7,
    month: 30,
    all: ALL_TIME_WINDOW_DAYS,
};

export const RANGE_WINDOW_MESSAGE: Record<Exclude<RangeValue, 'all'>, string> = {
    week: 'progress.window.week',
    month: 'progress.window.month',
};

export type RangeValue = 'week' | 'month' | 'all';

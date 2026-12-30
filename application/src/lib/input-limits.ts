import { BadRequestError } from './errors.ts';

// Generous ceilings, not dietary advice: they only keep a typo or a script from overflowing an integer column or
// bending the dashboard out of shape.
export const MAX_ITEM_CALORIES = 20_000;
export const MAX_ITEM_GRAMS = 20_000;
export const MAX_FOOD_NAME_LENGTH = 200;
export const MAX_DISPLAY_NAME_LENGTH = 100;

const OLDEST = Date.UTC(2000, 0, 1);
// A day of slack covers every time zone's "today".
const FUTURE_SLACK_MS = 24 * 60 * 60 * 1000;

/** @throws {BadRequestError} If a logged date lies before 2000 or more than a day ahead. */
export function assertPlausibleDate(field: string, date: Date): void {
    if (date.getTime() < OLDEST || date.getTime() > Date.now() + FUTURE_SLACK_MS) {
        throw new BadRequestError(`${field} must be between 2000-01-01 and today.`);
    }
}

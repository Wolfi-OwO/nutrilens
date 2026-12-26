import type { MealLog } from '@/types/api';

// Same 7-day rolling window the progress page uses, so the dashboard's "This
// week" sparkline and the progress trends tell exactly the same story.
export const WEEK_DAYS = 7;

export function mealTypeOf(loggedAt: string): MealType {
    const hour = new Date(loggedAt).getHours();
    if (hour < 11) return 'breakfast';
    if (hour < 15) return 'lunch';
    if (hour < 21) return 'dinner';
    return 'snacks';
}

export const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

export function greetingId(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'dashboard.greeting.morning';
    if (hour < 18) return 'dashboard.greeting.afternoon';
    return 'dashboard.greeting.evening';
}

export function sortMeals(meals: MealLog[], sortKey: SortKey, sortDir: SortDir): MealLog[] {
    const sorted = [...meals].sort((a, b) => {
        const av = sortKey === 'time' ? new Date(a.loggedAt).getTime() : a.totalCalories;
        const bv = sortKey === 'time' ? new Date(b.loggedAt).getTime() : b.totalCalories;
        return av - bv;
    });
    return sortDir === 'desc' ? sorted.reverse() : sorted;
}

// The API's MealLog has no meal-type field, so "meals" is derived from the
// logged hour like a nutrition app would do it — a loose partition, not a
// strict breakfast/lunch boundary.
//
// The values are stable keys, not display strings: they index MEAL_ORDER and
// build a message id, so translating "Breakfast" never touches the grouping.
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type SortKey = 'time' | 'calories';
export type SortDir = 'asc' | 'desc';

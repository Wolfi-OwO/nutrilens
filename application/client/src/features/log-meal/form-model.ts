import type { IntlShape } from 'react-intl';
import { z } from 'zod';
import { scaleToPortion } from '@/lib/portion-macros';
import type { PhotoPrediction } from '@/types/api';

// Zod schema: form fields are coerced from strings (HTML inputs) to numbers.
// Number inputs with empty values send empty strings to the form, which zod's
// pipe and coerce converts and validates.
//
// Built per render from the active locale, not once at module scope: zod bakes
// each message into the schema when the schema is constructed, so a
// module-level schema would keep serving whichever language was active when
// this module was first evaluated. Same reasoning as login.tsx and plan.tsx.
export function buildFormSchema(intl: IntlShape) {
    const itemSchema = z.object({
        foodName: z
            .string()
            .trim()
            .min(1, intl.formatMessage({ id: 'logMeal.validation.foodName' }))
            .max(200, intl.formatMessage({ id: 'logMeal.validation.foodNameLong' })),
        portionGrams: z
            .string()
            .pipe(z.coerce.number())
            .pipe(
                z
                    .number()
                    .positive(intl.formatMessage({ id: 'logMeal.validation.portion' }))
                    .max(20_000, intl.formatMessage({ id: 'logMeal.validation.tooManyGrams' })),
            ),
        // Number('') is 0, so without this a dish with no nutrition data was
        // saved as a 0 kcal meal.
        calories: z
            .string()
            .trim()
            .min(1, intl.formatMessage({ id: 'logMeal.validation.caloriesMissing' }))
            .pipe(z.coerce.number())
            .pipe(
                z
                    .number()
                    .nonnegative(intl.formatMessage({ id: 'logMeal.validation.calories' }))
                    .max(20_000, intl.formatMessage({ id: 'logMeal.validation.tooManyCalories' })),
            ),
        // Each optional macro carries its own message. They used to share zod's
        // default ("Number must be greater than or equal to 0") and, worse, no
        // message was rendered at all: a negative protein value failed validation,
        // blocked the submit, and left the page looking like the button was dead.
        proteinGrams: z
            .string()
            .pipe(z.coerce.number())
            .pipe(
                z
                    .number()
                    .nonnegative(intl.formatMessage({ id: 'logMeal.validation.proteinNegative' }))
                    .max(20_000, intl.formatMessage({ id: 'logMeal.validation.tooManyGrams' })),
            )
            .optional(),
        carbGrams: z
            .string()
            .pipe(z.coerce.number())
            .pipe(
                z
                    .number()
                    .nonnegative(intl.formatMessage({ id: 'logMeal.validation.carbsNegative' }))
                    .max(20_000, intl.formatMessage({ id: 'logMeal.validation.tooManyGrams' })),
            )
            .optional(),
        fatGrams: z
            .string()
            .pipe(z.coerce.number())
            .pipe(
                z
                    .number()
                    .nonnegative(intl.formatMessage({ id: 'logMeal.validation.fatNegative' }))
                    .max(20_000, intl.formatMessage({ id: 'logMeal.validation.tooManyGrams' })),
            )
            .optional(),
    });
    return z.object({ items: z.array(itemSchema).min(1) });
}

// Empty strings render as empty in number inputs (not "0"), so users see a blank field
// rather than a prefilled zero. Validation via zod coercion catches empty string with
// a proper error message.
export const EMPTY_ITEM: FormInputs['items'][0] = {
    foodName: '',
    portionGrams: '',
    calories: '',
};

export function formatLabel(label: string): string {
    return label.replaceAll('_', ' ');
}

/** @returns The number a numeric form field holds, or 0 for an empty or unparseable one. */
export function fieldNumber(value: string | undefined): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

// Prefills a single-item form from an AI prediction, including its per-100g
// macros (when the model returned any) scaled to a 100g default portion —
// previously applyPrediction only carried the food name across and silently
// dropped macros the API had already provided, forcing a re-type of numbers
// the AI had already estimated.
export function buildItemFromPrediction(prediction: PhotoPrediction): FormInputs['items'][0] {
    const item: FormInputs['items'][0] = {
        ...EMPTY_ITEM,
        foodName: formatLabel(prediction.label),
        portionGrams: '100',
    };
    if (!prediction.macros) return item;
    const scaled = scaleToPortion(prediction.macros, 100);
    return {
        ...item,
        calories: scaled.calories !== null ? String(scaled.calories) : '',
        proteinGrams: scaled.proteinGrams !== null ? String(scaled.proteinGrams) : '',
        carbGrams: scaled.carbGrams !== null ? String(scaled.carbGrams) : '',
        fatGrams: scaled.fatGrams !== null ? String(scaled.fatGrams) : '',
    };
}

export type FormValues = z.infer<ReturnType<typeof buildFormSchema>>;

// Form input type: HTML inputs send strings for all fields, including numeric ones.
// After zod validation, these are coerced to numbers (FormValues).
export type FormInputs = {
    items: Array<{
        foodName: string;
        portionGrams: string;
        calories: string;
        proteinGrams?: string;
        carbGrams?: string;
        fatGrams?: string;
    }>;
};

export type Stage = 'idle' | 'analyzing' | 'reviewing';

// Two distinct causes land the user on the same manual-entry fallback (ADR-0003),
// but they are different situations — one means "try again later", the other
// means "this food isn't in the model's vocabulary" — so they get separate copy
// and icons rather than one generic "something went wrong" line.
export type AiFallbackReason = 'unreachable' | 'not_recognized';

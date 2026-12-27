import { Controller } from 'react-hook-form';
import { FormattedMessage, useIntl } from 'react-intl';
import { Plus, Trash2, ScanBarcode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FoodSearchCombobox, type FoodSearchResult } from '@/components/food-search-combobox';
import { scaleToPortion } from '@/lib/portion-macros';
import { cn } from '@/lib/utils';
import type { PerHundredGramMacros } from '@/types/api';
import { EMPTY_ITEM, type FormInputs, type FormValues } from '@/features/log-meal/form-model';
import { FieldError } from '@/features/log-meal/parts';

import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Control } from 'react-hook-form';
import type {
    FieldArrayWithId,
    FieldErrors,
    UseFieldArrayAppend,
    UseFieldArrayRemove,
    UseFormRegister,
} from 'react-hook-form';

export function MealItemsCard({
    register,
    append,
    catalogLinkRef,
    control,
    errors,
    fields,
    handleFoodSelect,
    macrosLockedRef,
    remove,
    setMacroField,
    setScanTarget,
}: {
    register: UseFormRegister<FormInputs>;
    append: UseFieldArrayAppend<FormInputs, 'items'>;
    remove: UseFieldArrayRemove;
    control: Control<FormInputs, unknown, FormValues>;
    errors: FieldErrors<FormInputs>;
    fields: FieldArrayWithId<FormInputs, 'items', 'id'>[];
    handleFoodSelect: (index: number, fieldId: string, result: FoodSearchResult) => void;
    catalogLinkRef: MutableRefObject<Record<string, PerHundredGramMacros>>;
    macrosLockedRef: MutableRefObject<Record<string, boolean>>;
    setMacroField: (
        index: number,
        field: 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams',
        value: number | null,
    ) => void;
    setScanTarget: Dispatch<SetStateAction<{ index: number; fieldId: string } | null>>;
}) {
    const intl = useIntl();
    return (
        <Card>
            <CardContent className="flex flex-col gap-5 pt-6">
                {fields.map((field, index) => (
                    // A fieldset per item, not a bare div: with three
                    // items the old markup read out as "Food, Portion,
                    // Calories…" three times over with no boundary
                    // between them, and no way to tell which row a
                    // "Remove item" button belonged to.
                    <fieldset
                        key={field.id}
                        className="relative flex flex-col gap-3 border-b border-border pb-5 last:border-0 last:pb-0"
                    >
                        <legend
                            className={cn(
                                'text-xs font-semibold text-muted-foreground',
                                // A legend is not a flex item, so the
                                // fieldset's gap does not apply to it —
                                // without this it sits flush against the
                                // "Food" label below.
                                fields.length > 1 && 'mb-1.5',
                                // One item needs no numbering on screen; a
                                // screen reader still gets the boundary.
                                fields.length === 1 && 'sr-only',
                            )}
                        >
                            <FormattedMessage id="logMeal.item" values={{ number: index + 1 }} />
                        </legend>
                        {fields.length > 1 && (
                            <button
                                type="button"
                                onClick={() => remove(index)}
                                className="absolute -top-2.5 right-0 flex h-11 pointer-coarse:min-h-[44px] w-11 pointer-coarse:min-w-[44px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                                aria-label={intl.formatMessage(
                                    { id: 'logMeal.removeItem' },
                                    { number: index + 1 },
                                )}
                            >
                                <Trash2 size={16} strokeWidth={2} />
                            </button>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor={`items.${index}.foodName`}>
                                <FormattedMessage id="logMeal.food" />
                            </Label>
                            <Controller
                                control={control}
                                name={`items.${index}.foodName`}
                                render={({ field: nameField }) => (
                                    <FoodSearchCombobox
                                        id={`items.${index}.foodName`}
                                        value={nameField.value}
                                        onChange={nameField.onChange}
                                        onBlur={nameField.onBlur}
                                        inputRef={nameField.ref}
                                        placeholder={intl.formatMessage({
                                            id: 'logMeal.foodPlaceholder',
                                        })}
                                        aria-invalid={!!errors.items?.[index]?.foodName}
                                        aria-describedby={
                                            errors.items?.[index]?.foodName
                                                ? `items.${index}.foodName-error`
                                                : undefined
                                        }
                                        onSelect={(result) =>
                                            handleFoodSelect(index, field.id, result)
                                        }
                                    />
                                )}
                            />
                            <button
                                type="button"
                                onClick={() => setScanTarget({ index, fieldId: field.id })}
                                className="inline-flex w-fit items-center gap-1.5 pointer-coarse:min-h-[44px] text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <ScanBarcode size={14} aria-hidden="true" />
                                <FormattedMessage id="barcode.scan" />
                            </button>
                            <FieldError
                                id={`items.${index}.foodName-error`}
                                message={errors.items?.[index]?.foodName?.message}
                            />
                        </div>

                        {/* Two tiers, because the five fields are not five
                    equal decisions. Portion and calories are the
                    pair that must be right and the only two that
                    block the submit; protein/carbs/fat arrive
                    pre-filled from the catalogue and are an
                    override, not an entry. The old flat
                    grid-cols-5 gave all five the same weight and,
                    at the sm breakpoint, wrapped "Carbs" under
                    "Portion" in a ragged 3+2 block. */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor={`items.${index}.portionGrams`}>
                                    <FormattedMessage id="logMeal.portion" />
                                </Label>
                                <Input
                                    id={`items.${index}.portionGrams`}
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="any"
                                    aria-invalid={!!errors.items?.[index]?.portionGrams}
                                    aria-describedby={
                                        errors.items?.[index]?.portionGrams
                                            ? `items.${index}.portionGrams-error`
                                            : undefined
                                    }
                                    {...register(`items.${index}.portionGrams`, {
                                        onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                                            // Recompute from the catalog's per-100g figures on a
                                            // portion-size edit, but only while this row is still
                                            // linked to a catalog pick and the user hasn't since
                                            // hand-edited a macro — at that point their number is
                                            // deliberate and a portion change shouldn't clobber it.
                                            const per100g = catalogLinkRef.current[field.id];
                                            if (!per100g || macrosLockedRef.current[field.id])
                                                return;
                                            const grams = Number(event.target.value);
                                            if (!Number.isFinite(grams) || grams <= 0) return;
                                            const scaled = scaleToPortion(per100g, grams);
                                            setMacroField(index, 'calories', scaled.calories);
                                            setMacroField(
                                                index,
                                                'proteinGrams',
                                                scaled.proteinGrams,
                                            );
                                            setMacroField(index, 'carbGrams', scaled.carbGrams);
                                            setMacroField(index, 'fatGrams', scaled.fatGrams);
                                        },
                                    })}
                                />
                                <FieldError
                                    id={`items.${index}.portionGrams-error`}
                                    message={errors.items?.[index]?.portionGrams?.message}
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <Label
                                    htmlFor={`items.${index}.calories`}
                                    className="flex items-center gap-1.5"
                                >
                                    {/* Decorative colour dot echoing the same chart token used
                                app-wide for calories — always paired with the text label
                                and value, so it's never the sole carrier of meaning. */}
                                    <span
                                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-chart-calorie"
                                        aria-hidden="true"
                                    />
                                    <FormattedMessage id="macro.calories" />
                                </Label>
                                <Input
                                    id={`items.${index}.calories`}
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="any"
                                    aria-invalid={!!errors.items?.[index]?.calories}
                                    aria-describedby={
                                        errors.items?.[index]?.calories
                                            ? `items.${index}.calories-error`
                                            : undefined
                                    }
                                    {...register(`items.${index}.calories`, {
                                        onChange: () => {
                                            macrosLockedRef.current[field.id] = true;
                                        },
                                    })}
                                />
                                <FieldError
                                    id={`items.${index}.calories-error`}
                                    message={errors.items?.[index]?.calories?.message}
                                />
                            </div>
                        </div>

                        <div className="rounded-lg bg-muted/50 p-3">
                            <p className="mb-2 text-xs text-muted-foreground">
                                <FormattedMessage id="logMeal.macrosHint" />
                            </p>
                            <div className="grid grid-cols-3 items-end gap-2 [&>div]:min-w-0 [&_label]:min-w-0 [&_label]:hyphens-auto [&_label]:break-words">
                                <div className="flex flex-col gap-1.5">
                                    <Label
                                        htmlFor={`items.${index}.proteinGrams`}
                                        className="flex items-center gap-1.5"
                                    >
                                        <span
                                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-chart-protein"
                                            aria-hidden="true"
                                        />
                                        <FormattedMessage id="macro.proteinGrams" />
                                    </Label>
                                    <Input
                                        id={`items.${index}.proteinGrams`}
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        aria-invalid={!!errors.items?.[index]?.proteinGrams}
                                        aria-describedby={
                                            errors.items?.[index]?.proteinGrams
                                                ? `items.${index}.proteinGrams-error`
                                                : undefined
                                        }
                                        {...register(`items.${index}.proteinGrams`, {
                                            onChange: () => {
                                                macrosLockedRef.current[field.id] = true;
                                            },
                                        })}
                                    />
                                    <FieldError
                                        id={`items.${index}.proteinGrams-error`}
                                        message={errors.items?.[index]?.proteinGrams?.message}
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label
                                        htmlFor={`items.${index}.carbGrams`}
                                        className="flex items-center gap-1.5"
                                    >
                                        <span
                                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-chart-carb"
                                            aria-hidden="true"
                                        />
                                        <FormattedMessage id="macro.carbGrams" />
                                    </Label>
                                    <Input
                                        id={`items.${index}.carbGrams`}
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        aria-invalid={!!errors.items?.[index]?.carbGrams}
                                        aria-describedby={
                                            errors.items?.[index]?.carbGrams
                                                ? `items.${index}.carbGrams-error`
                                                : undefined
                                        }
                                        {...register(`items.${index}.carbGrams`, {
                                            onChange: () => {
                                                macrosLockedRef.current[field.id] = true;
                                            },
                                        })}
                                    />
                                    <FieldError
                                        id={`items.${index}.carbGrams-error`}
                                        message={errors.items?.[index]?.carbGrams?.message}
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label
                                        htmlFor={`items.${index}.fatGrams`}
                                        className="flex items-center gap-1.5"
                                    >
                                        <span
                                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-chart-fat"
                                            aria-hidden="true"
                                        />
                                        <FormattedMessage id="macro.fatGrams" />
                                    </Label>
                                    <Input
                                        id={`items.${index}.fatGrams`}
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="any"
                                        aria-invalid={!!errors.items?.[index]?.fatGrams}
                                        aria-describedby={
                                            errors.items?.[index]?.fatGrams
                                                ? `items.${index}.fatGrams-error`
                                                : undefined
                                        }
                                        {...register(`items.${index}.fatGrams`, {
                                            onChange: () => {
                                                macrosLockedRef.current[field.id] = true;
                                            },
                                        })}
                                    />
                                    <FieldError
                                        id={`items.${index}.fatGrams-error`}
                                        message={errors.items?.[index]?.fatGrams?.message}
                                    />
                                </div>
                            </div>
                        </div>
                    </fieldset>
                ))}

                <Button
                    type="button"
                    variant="ghost"
                    className="w-fit gap-2 text-muted-foreground"
                    onClick={() => {
                        append(EMPTY_ITEM);
                    }}
                    data-testid="add-item"
                >
                    <Plus size={16} strokeWidth={2} />
                    <FormattedMessage id="logMeal.addAnotherItem" />
                </Button>
            </CardContent>
        </Card>
    );
}

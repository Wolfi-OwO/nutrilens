import { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { FormattedMessage, FormattedTime, useIntl } from 'react-intl';
import { SourceBadge } from '@/components/dashboard/source-badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MealLog } from '@/types/api';
import type { MealType, SortDir } from './model';

// Column sort control for the meal list below: a plain toggle button
// (aria-pressed + a fully-worded aria-label carrying both the field and the
// resulting direction), not `aria-sort` — that attribute is only valid on a
// columnheader/rowheader cell, and this list is a styled <ul>, not a
// <table>, precisely so each row keeps its native `listitem` role (see
// MealSection below). Misusing aria-sort here would risk an
// aria-allowed-attr violation for a cosmetic win.
export function SortToggle({
    active,
    dir,
    onClick,
    labelId,
    ascId,
    descId,
}: {
    active: boolean;
    dir: SortDir;
    onClick: () => void;
    labelId: string;
    ascId: string;
    descId: string;
}) {
    const intl = useIntl();
    const Icon = dir === 'asc' ? ArrowUp : ArrowDown;
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={active}
            aria-label={intl.formatMessage({ id: active && dir === 'desc' ? descId : ascId })}
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase transition-colors',
                active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
        >
            <FormattedMessage id={labelId} />
            {active && <Icon size={12} strokeWidth={2.5} aria-hidden="true" />}
        </button>
    );
}

export function MealSection({
    type,
    meals,
    kcal,
    onDelete,
    deletePending,
}: {
    type: MealType;
    meals: MealLog[];
    kcal: number;
    onDelete: (id: string) => void;
    deletePending: boolean;
}) {
    const intl = useIntl();
    const mealName = intl.formatMessage({ id: `dashboard.meal.${type}` });

    return (
        <section
            aria-label={intl.formatMessage({ id: 'dashboard.mealSection' }, { meal: mealName })}
        >
            <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-foreground">{mealName}</h3>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    <FormattedMessage id="unit.kcal" values={{ value: kcal }} />
                </span>
            </div>
            {/* A styled <ul>/<li> list, not a literal <table>: each row keeps
                its native `listitem` role, which is what the meal-logging
                e2e spec scopes its "450 kcal" assertion to
                (getByRole('listitem').filter({ hasText })). A real <table>
                row can't carry that role without an aria-required-parent
                violation, so the dense, sortable "table" look here is CSS —
                the sort controls above this list, not aria-sort. */}
            <ul className="flex flex-col gap-1.5">
                {meals.map((meal) => {
                    const names = meal.items.map((item) => item.foodName).join(', ');
                    return (
                        <li
                            key={meal.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
                        >
                            <div className="min-w-0 flex-1">
                                {/* Wraps to two lines on a phone, one dense line
                                    from `sm` up. Measured at 320px: the row is
                                    288px and its right-hand cluster is already at
                                    its floor (27px icon badge + 58px kcal + a 44px
                                    delete target), so the name gets 101px -- about
                                    twelve characters, and "Vollkornbrot mit
                                    Avocado" needs 192px. One line therefore cannot
                                    identify the row at this width, and the name is
                                    the only thing that does. Two lines cost row
                                    height, which a phone list can afford; the
                                    desktop table rhythm keeps its single line.

                                    break-words is the other half of it, and it is
                                    not decoration: line-clamp only breaks at word
                                    boundaries, so a single long German compound
                                    with no space in it cannot wrap at all and gets
                                    sliced mid-word with NO ellipsis --
                                    "Studentenfutter" rendered as "Studentenfutt"
                                    on a 320px capture. overflow-wrap lets the word
                                    itself break. `title` carries the untruncated
                                    name at every width, for the desktop
                                    single-line clamp as much as for this one. */}
                                <p
                                    title={names}
                                    className="line-clamp-2 font-medium break-words text-foreground sm:line-clamp-1"
                                >
                                    {names}
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    <span>
                                        {/* 2-digit, not numeric: `numeric` renders
                                            "8:00" where every German clock reads
                                            "08:00", and the column of times in this
                                            list then does not align either. */}
                                        <FormattedTime
                                            value={meal.loggedAt}
                                            hour="2-digit"
                                            minute="2-digit"
                                        />
                                    </span>
                                    <span className="hidden sm:inline">
                                        {' · '}
                                        <FormattedMessage
                                            id="dashboard.mealMacros"
                                            values={{
                                                protein: Math.round(meal.proteinGrams),
                                                carbs: Math.round(meal.carbGrams),
                                                fat: Math.round(meal.fatGrams),
                                            }}
                                        />
                                    </span>
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                                <SourceBadge source={meal.source} />
                                <span className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-foreground">
                                    <FormattedMessage
                                        id="unit.kcal"
                                        values={{ value: meal.totalCalories }}
                                    />
                                </span>
                                <DeleteMealButton
                                    mealId={meal.id}
                                    onDelete={onDelete}
                                    disabled={deletePending}
                                />
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

// Deletion is two clicks on purpose: the only page that lists a meal is the
// dashboard, and there is no undo on the API, so a single stray tap on the
// trash would be permanent. "Delete?" + "Cancel" keeps that from happening
// without adding a modal.
export function DeleteMealButton({
    mealId,
    onDelete,
    disabled,
}: {
    mealId: string;
    onDelete: (id: string) => void;
    disabled: boolean;
}) {
    const [confirming, setConfirming] = useState(false);
    const intl = useIntl();

    if (confirming) {
        return (
            <div className="flex items-center gap-1">
                <Button
                    variant="destructive"
                    size="sm"
                    className="px-2 text-xs"
                    disabled={disabled}
                    onClick={() => {
                        onDelete(mealId);
                        setConfirming(false);
                    }}
                >
                    <FormattedMessage id="dashboard.deleteMealConfirm" />
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 text-xs"
                    onClick={() => setConfirming(false)}
                >
                    <FormattedMessage id="common.cancel" />
                </Button>
            </div>
        );
    }

    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label={intl.formatMessage({ id: 'dashboard.deleteMeal' })}
            title={intl.formatMessage({ id: 'dashboard.deleteMeal' })}
            className="text-muted-foreground hover:text-destructive"
            onClick={() => setConfirming(true)}
        >
            <Trash2 size={16} strokeWidth={2} />
        </Button>
    );
}

// Per-day hydration kept in localStorage: a single integer of glasses. No
// backend field exists for it and the dashboard is the only consumer, so a
// tiny client-side tile beats introducing an API schema for it.
// ponytail: single global key, per-day reset handled by stamping the day
// string alongside — split keys per day if multi-day history is ever wanted.

import { useWatch } from 'react-hook-form';
import type { Control } from 'react-hook-form';
import { FormattedMessage, FormattedNumber, useIntl } from 'react-intl';
import { cn } from '@/lib/utils';
import { fieldNumber } from './form-model';
import type { FormInputs, FormValues, Stage } from './form-model';

/**
 * One error line, wired to its field by id.
 *
 * Previously only `foodName` rendered a message: every other field set
 * `aria-invalid` and showed nothing, so a negative protein value blocked the
 * submit with no explanation anywhere on the page.
 *
 * role="alert" so a screen reader announces the message as it appears —
 * without it, an error that shows up after a blur (no focus change of its
 * own) is silent to anyone not looking at the screen.
 */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
    if (!message) return null;
    return (
        <p id={id} role="alert" className="text-sm text-destructive">
            {message}
        </p>
    );
}

const STAGE_ORDER: Stage[] = ['idle', 'analyzing', 'reviewing'];
const STAGE_LABELS: Record<Stage, string> = {
    idle: 'logMeal.stage.capture',
    analyzing: 'logMeal.stage.analyze',
    reviewing: 'logMeal.stage.review',
};

/**
 * The segmented 3-stage tracker: capture -> analyze -> review. Always
 * rendered, on every stage, so the current position in the flow is never
 * implicit — the old page had no indication a photo-driven log was a
 * multi-step process at all, only a subtitle that changed wording.
 *
 * A plain ordered list with `aria-current="step"` on the active item, the
 * same pattern a breadcrumb or wizard uses natively — no extra ARIA role
 * needed beyond that.
 */
export function StageIndicator({ stage }: { stage: Stage }) {
    const intl = useIntl();
    const activeIndex = STAGE_ORDER.indexOf(stage);
    return (
        <ol
            aria-label={intl.formatMessage({ id: 'logMeal.stage.label' })}
            className="seg-seam flex overflow-hidden rounded-full border border-border"
        >
            {STAGE_ORDER.map((step, index) => {
                const isActive = index === activeIndex;
                const isDone = index < activeIndex;
                return (
                    <li key={step} className="flex-1" aria-current={isActive ? 'step' : undefined}>
                        <div
                            className={cn(
                                'flex items-center justify-center gap-1.5 px-2 py-2 text-2xs font-semibold tracking-wide uppercase transition-colors',
                                isActive
                                    ? 'bg-primary text-primary-foreground'
                                    : isDone
                                      ? 'bg-primary/15 text-primary-strong'
                                      : 'bg-card text-muted-foreground',
                            )}
                        >
                            <span aria-hidden="true" className="font-display tabular-nums">
                                {index + 1}
                            </span>
                            <FormattedMessage id={STAGE_LABELS[step]} />
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

/**
 * The running total of what is in the form, and what it does to today's target.
 *
 * Subscribes through useWatch rather than the parent re-rendering on every
 * keystroke: only this subtree re-renders while the user types a portion.
 */
export function MealTotals({
    control,
    caloriesSoFar,
    calorieTarget,
}: {
    // All three of useForm's type parameters, not just the first: the resolver
    // transforms FormInputs (strings) into FormValues (numbers), and a
    // one-parameter Control describes a form whose resolver returns strings.
    control: Control<FormInputs, unknown, FormValues>;
    caloriesSoFar: number;
    calorieTarget: number | null;
}) {
    const items = useWatch({ control, name: 'items' }) as FormInputs['items'] | undefined;

    const totals = (items ?? []).reduce(
        (acc, item) => ({
            calories: acc.calories + fieldNumber(item.calories),
            protein: acc.protein + fieldNumber(item.proteinGrams),
            carbs: acc.carbs + fieldNumber(item.carbGrams),
            fat: acc.fat + fieldNumber(item.fatGrams),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

    const projected = caloriesSoFar + totals.calories;
    const over = calorieTarget !== null && projected > calorieTarget;
    const pct =
        calorieTarget !== null && calorieTarget > 0
            ? Math.min(100, Math.round((projected / calorieTarget) * 100))
            : 0;

    return (
        // Cobalt-headed: border-border-key is the key-tile edge token, reserved
        // for the one highest-emphasis tile on a screen — here, the panel that
        // stays on screen and carries the number the whole page is for.
        <div className="overflow-hidden rounded-xl border border-border-key bg-card shadow-elev-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-primary/10 px-4 py-3">
                <h2 className="text-xs font-semibold tracking-wide text-primary-strong uppercase">
                    <FormattedMessage id="logMeal.thisMeal" />
                </h2>
                <p className="font-display text-2xl font-bold tabular-nums text-foreground">
                    <FormattedNumber value={Math.round(totals.calories)} />
                    <span className="ml-1 text-sm font-medium text-muted-foreground">kcal</span>
                </p>
            </div>

            <div className="flex flex-col gap-3.5 p-4">
                <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                    <MacroTotal
                        labelId="macro.protein"
                        grams={totals.protein}
                        colorClass="bg-chart-protein"
                    />
                    <MacroTotal
                        labelId="macro.carbs"
                        grams={totals.carbs}
                        colorClass="bg-chart-carb"
                    />
                    <MacroTotal labelId="macro.fat" grams={totals.fat} colorClass="bg-chart-fat" />
                </dl>

                {calorieTarget !== null && (
                    <div>
                        <p className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted-foreground">
                            <span>
                                <FormattedMessage id="logMeal.afterLogging" />
                            </span>
                            <span
                                className={cn(
                                    'font-display tabular-nums',
                                    over ? 'font-semibold text-destructive' : 'text-foreground',
                                )}
                            >
                                <FormattedMessage
                                    id="logMeal.projected"
                                    values={{
                                        projected: Math.round(projected),
                                        target: Math.round(calorieTarget),
                                    }}
                                />
                                {/* The over-target case is stated in words as well as
                                    colour — the red fill alone would carry meaning by
                                    hue only. */}
                                {over && (
                                    <FormattedMessage
                                        id="logMeal.overBy"
                                        values={{ over: Math.round(projected - calorieTarget) }}
                                    />
                                )}
                            </span>
                        </p>
                        {/* House pattern (water-card, macro-bar): muted track, coloured
                            child bound to width, --motion-standard on the width.
                            Over target swaps the solid fill for .over-target's
                            45-degree hatch, so "over" reads in greyscale too, not
                            only through the words above. */}
                        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full transition-[width] duration-[var(--motion-standard)] ease-out',
                                    over ? 'over-target' : 'bg-chart-calorie',
                                )}
                                style={{ width: `${String(pct)}%` }}
                                aria-hidden="true"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export function MacroTotal({
    labelId,
    grams,
    colorClass,
}: {
    labelId: string;
    grams: number;
    colorClass: string;
}) {
    return (
        <div className="flex items-baseline gap-1.5">
            <span
                className={cn('h-1.5 w-1.5 shrink-0 rounded-full', colorClass)}
                aria-hidden="true"
            />
            <dt className="text-muted-foreground">
                <FormattedMessage id={labelId} />
            </dt>
            <dd className="font-mono font-semibold tabular-nums text-foreground">
                <FormattedMessage id="unit.grams" values={{ value: Math.round(grams) }} />
            </dd>
        </div>
    );
}

// Alternative-prediction confidence: a plain neutral bar, not accent/destructive
// coloured — that semantic treatment is reserved for the single top prediction,
// which is the only one backed by the API's own isConfident verdict. These are
// just "how sure was the model", shown for comparison, not a pass/fail signal.
export function ConfidenceBar({ confidence }: { confidence: number }) {
    const pct = Math.round(confidence * 100);
    return (
        <span className="flex shrink-0 items-center gap-2">
            <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span
                    className="block h-full rounded-full bg-foreground/50"
                    style={{ width: `${String(Math.max(pct, 4))}%` }}
                />
            </span>
            <span className="w-9 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                <FormattedNumber value={confidence} style="percent" />
            </span>
        </span>
    );
}

export function NutrientStat({
    labelId,
    value,
    unit,
    colorClass,
}: {
    labelId: string;
    value: number | null;
    unit?: string;
    colorClass: string;
}) {
    return (
        <div className="flex flex-col items-center gap-1 rounded-lg bg-card/70 py-2">
            <span className={cn('h-1.5 w-5 rounded-full', colorClass)} aria-hidden="true" />
            <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                <FormattedMessage id={labelId} />
            </dt>
            <dd className="font-mono text-sm font-semibold tabular-nums text-foreground">
                {value === null ? (
                    '—'
                ) : (
                    <>
                        <FormattedNumber value={value} />
                        {unit ?? ''}
                    </>
                )}
            </dd>
        </div>
    );
}

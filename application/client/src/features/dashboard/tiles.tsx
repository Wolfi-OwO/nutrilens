import { useMemo } from 'react';
import { Beef, Droplet, Wheat } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { FormattedDate, FormattedMessage, FormattedNumber, useIntl } from 'react-intl';
import {
    Area,
    AreaChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { MacroBar } from '@/components/dashboard/macro-bar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EdgeTick } from '@/components/ui/chart-ticks';
import { cn } from '@/lib/utils';
import { MEAL_ORDER, WEEK_DAYS } from './model';
import type { MealType } from './model';

// Werkbank's key tile: cobalt-blocked header, the day's kcal at 92px
// (text-6xl), the segmented capacity bar, and the full-bleed 7-day
// sparkline — the primary metric on the page, everything else on this
// screen is subordinate to it.
export function KeyTile({
    consumed,
    target,
    mealCount,
    kcalByType,
    drinksKcal,
    trend,
    hasAnyLogsEver,
}: {
    consumed: number;
    target: number;
    mealCount: number;
    kcalByType: Map<MealType, number>;
    drinksKcal: number;
    trend: { label: string; calories: number }[];
    hasAnyLogsEver: boolean;
}) {
    const isOver = consumed > target;
    const remaining = Math.max(target - consumed, 0);

    return (
        <Card className="flex flex-col overflow-hidden border-border-key lg:col-span-7">
            <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-4">
                <div>
                    <p className="text-sm font-semibold text-foreground">
                        <FormattedMessage id="dashboard.todaysIntake" />
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        <FormattedDate
                            value={new Date()}
                            weekday="long"
                            month="long"
                            day="numeric"
                        />
                        {' · '}
                        <FormattedMessage id="dashboard.mealCount" values={{ count: mealCount }} />
                    </p>
                </div>
                <p className="font-mono text-sm tabular-nums text-muted-foreground">
                    <FormattedMessage
                        id="dashboard.consumedOfTarget"
                        values={{ consumed, target }}
                    />
                </p>
            </div>

            <div className="flex flex-1 flex-col gap-5 p-5">
                <div className="flex items-end gap-3">
                    <span
                        className="font-display text-6xl font-bold tabular-nums text-foreground"
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        <FormattedNumber
                            value={Math.round(isOver ? consumed - target : remaining)}
                        />
                    </span>
                    <span className="pb-2 text-sm font-semibold text-muted-foreground">
                        <FormattedMessage id={isOver ? 'calorieRing.over' : 'calorieRing.left'} />
                    </span>
                </div>

                <CapacityBar
                    kcalByType={kcalByType}
                    drinksKcal={drinksKcal}
                    consumed={consumed}
                    target={target}
                />

                <WeekSparkline trend={trend} target={target} hasAnyLogsEver={hasAnyLogsEver} />
            </div>
        </Card>
    );
}

// The signature decision: a capacity bar instead of a ring, segmented by
// meal at decreasing opacity so the tile answers "what did I spend it on"
// and "what's left" in one glance — a ring can only show the total. Widths
// are proportional to whichever of consumed/target is larger, so an
// over-budget day still shows real proportions instead of clipping at 100%;
// the dashed marker then shows exactly where the target sat.
export function CapacityBar({
    kcalByType,
    drinksKcal,
    consumed,
    target,
}: {
    kcalByType: Map<MealType, number>;
    drinksKcal: number;
    consumed: number;
    target: number;
}) {
    const intl = useIntl();
    const denom = Math.max(consumed, target, 1);
    const remaining = Math.max(target - consumed, 0);
    const targetMarkerPct = target > 0 && target < denom ? (target / denom) * 100 : null;

    const OPACITY: Record<MealType, string> = {
        breakfast: 'bg-primary',
        lunch: 'bg-primary/80',
        dinner: 'bg-primary/60',
        snacks: 'bg-primary/40',
    };

    const segments = MEAL_ORDER.map((type) => ({
        type,
        kcal: kcalByType.get(type) ?? 0,
        pct: ((kcalByType.get(type) ?? 0) / denom) * 100,
    })).filter((s) => s.kcal > 0);
    const drinksPct = (drinksKcal / denom) * 100;

    const ariaLabel = [
        intl.formatMessage({ id: 'dashboard.capacityBarLabel' }),
        ...segments.map(
            (s) =>
                `${intl.formatMessage({ id: `dashboard.meal.${s.type}` })}: ${intl.formatMessage(
                    { id: 'unit.kcal' },
                    { value: Math.round(s.kcal) },
                )}`,
        ),
        drinksKcal > 0
            ? `${intl.formatMessage({ id: 'water.drinksKcal' })}: ${intl.formatMessage({ id: 'unit.kcal' }, { value: Math.round(drinksKcal) })}`
            : '',
        remaining > 0
            ? `${intl.formatMessage({ id: 'dashboard.remaining' })}: ${intl.formatMessage(
                  { id: 'unit.kcal' },
                  { value: Math.round(remaining) },
              )}`
            : '',
    ]
        .filter(Boolean)
        .join(', ');

    return (
        <div className="flex flex-col gap-2">
            <div
                role="img"
                aria-label={ariaLabel}
                className="seg-seam relative flex h-3 w-full overflow-hidden rounded-full bg-muted"
            >
                {segments.map((s) => (
                    <div
                        key={s.type}
                        className={cn('h-full', OPACITY[s.type])}
                        style={{ width: `${String(s.pct)}%` }}
                    />
                ))}
                {drinksKcal > 0 && (
                    <div
                        className="h-full bg-chart-water/60"
                        style={{ width: `${String(drinksPct)}%` }}
                    />
                )}
                {targetMarkerPct !== null && (
                    <div
                        aria-hidden="true"
                        className="absolute inset-y-0 border-l-2 border-dashed border-foreground/50"
                        style={{ left: `${String(targetMarkerPct)}%` }}
                    />
                )}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted-foreground">
                {segments.map((s) => (
                    <span key={s.type} className="inline-flex items-center gap-1.5">
                        <span
                            className={cn('h-2 w-2 rounded-full', OPACITY[s.type])}
                            aria-hidden="true"
                        />
                        <FormattedMessage id={`dashboard.meal.${s.type}`} />
                        <span className="font-mono tabular-nums">
                            <FormattedMessage
                                id="unit.kcal"
                                values={{ value: Math.round(s.kcal) }}
                            />
                        </span>
                    </span>
                ))}
                {drinksKcal > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            className="h-2 w-2 rounded-full bg-chart-water/60"
                            aria-hidden="true"
                        />
                        <FormattedMessage id="water.drinksKcal" />
                        <span className="font-mono tabular-nums">
                            <FormattedMessage
                                id="unit.kcal"
                                values={{ value: Math.round(drinksKcal) }}
                            />
                        </span>
                    </span>
                )}
                {remaining > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            className="h-2 w-2 rounded-full bg-muted-foreground/30"
                            aria-hidden="true"
                        />
                        <FormattedMessage id="dashboard.remaining" />
                        <span className="font-mono tabular-nums">
                            <FormattedMessage
                                id="unit.kcal"
                                values={{ value: Math.round(remaining) }}
                            />
                        </span>
                    </span>
                )}
            </div>
        </div>
    );
}

// Full-bleed 7-day sparkline, running to the key tile's own edges (the
// `-mx-5` wrapper cancels the tile's own p-5) — Werkbank's full-bleed treat­
// ment, margin={0} on the chart plus the negative-margin wrapper from the
// direction's own notes. Chart text stays on foreground/muted tokens; only
// the mark carries the accent colour.
export function WeekSparkline({
    trend,
    target,
    hasAnyLogsEver,
}: {
    trend: { label: string; calories: number }[];
    target: number;
    // Whether the account has ANY meal log at all, not just one inside this
    // 7-day window — a week with zero logged days still renders the (flat,
    // truthful) chart as long as the account isn't a genuine first-run. A
    // window-scoped check here would tell a returning user with an older
    // history "you haven't logged anything yet", which is the exact
    // "empty state must not imply no data on a filtered view" mistake.
    hasAnyLogsEver: boolean;
}) {
    const intl = useIntl();
    const total = trend.reduce((sum, day) => sum + day.calories, 0);
    const loggedDays = trend.filter((day) => day.calories > 0).length;

    // Keeps the target reference line on-screen even on a day far under it —
    // otherwise the axis auto-scales to the data alone and renders off-range.
    const axisMax = useMemo(() => {
        const dataMax = Math.max(0, ...trend.map((d) => d.calories));
        return Math.ceil((Math.max(dataMax, target) * 1.1) / 100) * 100;
    }, [trend, target]);

    return (
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4">
            <p className="text-xs font-semibold text-muted-foreground">
                <FormattedMessage id="dashboard.thisWeek" />
            </p>
            {!hasAnyLogsEver ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                    <FormattedMessage id="dashboard.noTrendYet" />
                </p>
            ) : (
                // -mx-5 does not widen a w-full box, it SHIFTS it: w-full is
                // 100% of the tile's PADDED width, so this bled 20px off the
                // left and stopped 20px short of the right edge. Measured off a
                // 1440px capture (area ended at 1065px inside a tile whose
                // content box ends at 1100px), not derived. calc(100%+2.5rem)
                // is the width that actually reaches both edges.
                <div className="-mx-5 h-28 w-[calc(100%+2.5rem)]">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trend} margin={{ top: 4, right: 2, left: 2, bottom: 0 }}>
                            <defs>
                                <linearGradient id="dashWeekArea" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.3} />
                                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <YAxis hide domain={[0, axisMax]} />
                            {/* EdgeTick clamps the first/last label's anchor —
                                on a full-bleed chart recharts centres them on the
                                tile edge and the SVG clips them ("Aug." for "28.
                                Aug.", "3. Se" for "3. Sept." on a real capture).
                                interval is no longer 0 either: seven labels do
                                not fit 320px and they overprinted each other
                                there; preserveStartEnd keeps the two that carry
                                the range and drops whatever will not fit. */}
                            <XAxis
                                dataKey="label"
                                tick={<EdgeTick />}
                                tickLine={false}
                                axisLine={{ stroke: 'var(--border)' }}
                                interval="preserveStartEnd"
                            />
                            <ReferenceLine
                                y={target}
                                stroke="var(--muted-foreground)"
                                strokeDasharray="4 4"
                                strokeOpacity={0.6}
                                label={{
                                    value: intl.formatMessage({ id: 'progress.chartTarget' }),
                                    // insideTopLeft, not ...Right: on a
                                    // full-bleed chart the right-anchored label
                                    // rendered half outside the SVG ("Zie|"), and
                                    // the right edge is also where the current
                                    // day's value sits, so the label collided
                                    // with the mark it annotates.
                                    position: 'insideTopLeft',
                                    fontSize: 10,
                                    fill: 'var(--muted-foreground)',
                                }}
                            />
                            {/* contentStyle alone is not enough: recharts'
                                default label/item text is near-black and
                                reads as black-on-near-black against --card
                                in dark mode unless explicitly overridden. */}
                            <Tooltip
                                // Recharts themes neither the cursor nor the
                                // label/value separator. The default cursor is a
                                // hardcoded #ccc, which is a near-white slab on
                                // --card in dark mode; the default separator
                                // renders "Kalorien : 1.100 kcal", with a space
                                // before the colon.
                                cursor={{ stroke: 'var(--border)' }}
                                separator=": "
                                contentStyle={{
                                    background: 'var(--card)',
                                    border: '1px solid var(--border)',
                                    borderRadius: 'var(--radius)',
                                    fontSize: 12,
                                }}
                                labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }}
                                itemStyle={{ color: 'var(--accent)' }}
                                formatter={(value) => [
                                    intl.formatMessage(
                                        { id: 'unit.kcal' },
                                        { value: Number(value) },
                                    ),
                                    intl.formatMessage({ id: 'macro.calories' }),
                                ]}
                            />
                            <Area
                                type="monotone"
                                dataKey="calories"
                                stroke="var(--accent)"
                                strokeWidth={2}
                                fill="url(#dashWeekArea)"
                                // A single logged day is one point: an area/line draws nothing for it.
                                dot={{ r: 3, fill: 'var(--accent)', stroke: 'var(--accent)' }}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <p className="text-2xs font-medium text-muted-foreground">
                        <FormattedMessage id="dashboard.weekTotal" values={{ days: WEEK_DAYS }} />
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                        <FormattedNumber value={total} />
                    </p>
                </div>
                <div>
                    <p className="text-2xs font-medium text-muted-foreground">
                        <FormattedMessage id="dashboard.daysLogged" />
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                        <FormattedMessage
                            id="dashboard.daysLoggedValue"
                            values={{ logged: loggedDays, total: WEEK_DAYS }}
                        />
                    </p>
                </div>
            </div>
        </div>
    );
}

// Secondary to the key tile: three macro bars, no ring, no chart of its
// own — subordinate on purpose (see the calorie-ring decision).
//
// flex flex-col is still load-bearing here: Card renders a plain <div>, so
// CardContent's own `flex-1` below has nothing to resolve against without it.
// The tile stretches to the span-7 key tile's height at 1440px, so the three
// rows have to fill that height on their own rather than be centred into it
// — centring (the previous approach) left ~140px of dead space above the
// first row and ~130px below the last, which read as unfinished on the
// flagship screen. Rows are now top-aligned and separated by a full-width
// divider (echoing the key tile's own hairline dividers) with generous
// padding, and each MacroBar (see its own file) is sized up a step. That
// closed most of the gap but not all of it at 1440px (measured: three rows
// still left ~150px of empty space below the last one, because the tile
// keeps stretching to match whatever the key tile's own chart needs). A
// "Gesamt" footer — the sum of the three already-fetched consumed/target
// values, pinned to the bottom with mt-auto the same way the key tile pins
// its own weekTotal/daysLogged footer — uses no new data and closes the
// rest: it reads as an intentional instrument summary line, not a patch.
export function MacroTile({
    protein,
    proteinTarget,
    carb,
    carbTarget,
    fat,
    fatTarget,
}: {
    protein: number;
    proteinTarget: number;
    carb: number;
    carbTarget: number;
    fat: number;
    fatTarget: number;
}) {
    const totalConsumed = protein + carb + fat;
    const totalTarget = proteinTarget + carbTarget + fatTarget;

    return (
        <Card className="flex flex-col lg:col-span-5">
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="progress.macros" />
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
                <div className="divide-y divide-border">
                    <MacroBar
                        labelId="macro.protein"
                        icon={Beef}
                        consumed={protein}
                        target={proteinTarget}
                        showRemaining
                        barClassName="bg-chart-protein"
                        iconClassName="bg-chart-protein/15 text-chart-protein"
                        className="py-4 first:pt-0 last:pb-0"
                    />
                    <MacroBar
                        labelId="macro.carbs"
                        icon={Wheat}
                        consumed={carb}
                        target={carbTarget}
                        showRemaining
                        barClassName="bg-chart-carb"
                        iconClassName="bg-chart-carb/15 text-chart-carb"
                        className="py-4 first:pt-0 last:pb-0"
                    />
                    <MacroBar
                        labelId="macro.fat"
                        icon={Droplet}
                        consumed={fat}
                        target={fatTarget}
                        showRemaining
                        barClassName="bg-chart-fat"
                        iconClassName="bg-chart-fat/15 text-chart-fat"
                        className="py-4 first:pt-0 last:pb-0"
                    />
                </div>
                <div className="mt-auto flex items-baseline justify-between border-t border-border pt-4">
                    <p className="text-2xs font-medium text-muted-foreground">
                        <FormattedMessage id="macro.totalLabel" />
                    </p>
                    <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        <FormattedMessage
                            id="macro.barValue"
                            values={{
                                consumed: Math.round(totalConsumed),
                                target: Math.round(totalTarget),
                                unit: 'g',
                            }}
                        />
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}

// Shared shell for the four dense span-3 tiles (Wasser, Serie, Gewicht,
// Mahlzeiten) — see the "Salz" note in the task report for why the fourth
// tile isn't sodium.
export function StatTile({
    titleId,
    icon: Icon,
    iconClassName,
    children,
}: {
    titleId: string;
    icon: LucideIcon;
    iconClassName: string;
    children: React.ReactNode;
}) {
    return (
        <Card className="flex flex-col p-4">
            <div className="flex items-center gap-2">
                <span
                    className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
                        iconClassName,
                    )}
                >
                    <Icon size={14} strokeWidth={2} />
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                    <FormattedMessage id={titleId} />
                </span>
            </div>
            <div className="mt-2 flex-1">{children}</div>
        </Card>
    );
}

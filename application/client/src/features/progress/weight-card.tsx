import { useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Minus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EdgeTick } from '@/components/ui/chart-ticks';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateWeightEntry } from '@/hooks/use-weight-entries';
import { ApiError } from '@/lib/api-client';
import { RANGE_WINDOW_MESSAGE } from './range';
import type { RangeValue } from './range';

export function WeightDelta({ delta }: { delta: number }) {
    // A flat colour would fail for colour-blind users on its own — the
    // arrow direction and the +/- sign are the real signal, colour is only
    // an accent on top of them.
    if (Math.abs(delta) < 0.05) {
        return (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground">
                <Minus size={14} strokeWidth={2.5} aria-hidden="true" />
                <FormattedMessage id="progress.noChange" />
            </span>
        );
    }
    const Icon = delta > 0 ? TrendingUp : TrendingDown;
    // Two messages rather than one with a conditional '+': the sign is a
    // literal that belongs in the catalogue, and ICU's own number formatting
    // already handles the minus sign and the decimal comma for German.
    return (
        <span className="inline-flex items-center gap-1 text-sm font-medium text-foreground">
            <Icon size={14} strokeWidth={2.5} className="text-accent" aria-hidden="true" />
            <FormattedMessage
                id={delta > 0 ? 'progress.deltaUp' : 'progress.deltaDown'}
                values={{ value: Number(delta.toFixed(1)) }}
            />
        </span>
    );
}

// Primary tile (span-8): the page's one giant numeral (current weight,
// 56px/text-4xl — already the right size under Werkbank's grown display
// scale, see the type-scale note in index.css) plus a full-bleed area
// chart running to the tile's own edges.
export function WeightCard({
    weightTrend,
    weightTrendAll,
    range,
}: {
    weightTrend: { date: string; label: string; kg: number }[];
    weightTrendAll: { date: string; label: string; kg: number }[];
    range: RangeValue;
}) {
    const intl = useIntl();
    const hasAnyWeight = weightTrendAll.length > 0;
    const delta =
        weightTrend.length >= 2 ? weightTrend[weightTrend.length - 1].kg - weightTrend[0].kg : null;
    const latest = weightTrendAll[weightTrendAll.length - 1];

    return (
        <Card className="flex flex-col lg:col-span-8">
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="progress.weight" />
                </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
                {!hasAnyWeight ? (
                    <EmptyState
                        icon={Scale}
                        title={intl.formatMessage({ id: 'progress.noWeighInsTitle' })}
                        description={intl.formatMessage({ id: 'progress.noWeighInsBody' })}
                        headingLevel={4}
                        testId="progress-weight-empty"
                    />
                ) : weightTrend.length === 0 ? (
                    // Real data exists, just not inside the selected window — this
                    // must never read as "you have no data" (see the empty-states
                    // rule against implying that on a filtered view).
                    <p className="py-2 text-sm text-muted-foreground">
                        <FormattedMessage
                            id="progress.noWeighInsInWindow"
                            values={{
                                window: intl.formatMessage({
                                    id: RANGE_WINDOW_MESSAGE[range as Exclude<RangeValue, 'all'>],
                                }),
                                weight: intl.formatMessage({ id: 'unit.kg' }, { value: latest.kg }),
                                date: latest.label,
                                value: (chunks) => (
                                    <span className="font-medium text-foreground">{chunks}</span>
                                ),
                            }}
                        />
                    </p>
                ) : weightTrend.length === 1 ? (
                    <p className="py-2 text-sm text-muted-foreground">
                        <FormattedMessage
                            id="progress.singleWeighIn"
                            values={{
                                weight: intl.formatMessage(
                                    { id: 'unit.kg' },
                                    { value: weightTrend[0].kg },
                                ),
                                date: weightTrend[0].label,
                                value: (chunks) => (
                                    <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                                        {chunks}
                                    </span>
                                ),
                            }}
                        />
                    </p>
                ) : (
                    <>
                        <div>
                            <div className="flex items-baseline gap-3">
                                <span className="font-display text-4xl font-semibold tabular-nums text-foreground">
                                    <FormattedMessage
                                        id="unit.kg"
                                        values={{
                                            value: Number(
                                                weightTrend[weightTrend.length - 1].kg.toFixed(1),
                                            ),
                                        }}
                                    />
                                </span>
                                {delta !== null && <WeightDelta delta={delta} />}
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">
                                <FormattedMessage
                                    id="progress.since"
                                    values={{ date: weightTrend[0].label }}
                                />
                            </p>
                        </div>
                        {/* Full-bleed to the tile edge: the -mx-6 wrapper cancels
                            CardContent's own px-6, and the chart's own margin is
                            near-zero — Werkbank's full-bleed treatment, the
                            fiddliest of the five recharts fixes to get right.
                            Two things were measured wrong here and both were
                            visible on a 14-day series:
                            - `flex-1` is `flex: 1 1 0%`, and in this column flex
                              container a 0% basis OVERRIDES h-48. The plot
                              rendered ~55px tall, which flattened a 2.6 kg drop
                              into a dead-straight line with a single y tick.
                            - `-mx-6 w-full` does not widen the box, it SHIFTS it:
                              w-full is 100% of the padded content width, so the
                              chart bled 24px off the left and stopped 24px short
                              on the right. calc(100%+3rem) is the actual bleed. */}
                        <div className="-mx-6 h-48 w-[calc(100%+3rem)]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart
                                    data={weightTrend}
                                    margin={{ top: 8, right: 10, left: 4, bottom: 0 }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="progressWeightArea"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="0%"
                                                stopColor="var(--accent)"
                                                stopOpacity={0.25}
                                            />
                                            <stop
                                                offset="100%"
                                                stopColor="var(--accent)"
                                                stopOpacity={0}
                                            />
                                        </linearGradient>
                                    </defs>
                                    <XAxis
                                        dataKey="label"
                                        tick={<EdgeTick />}
                                        tickLine={false}
                                        axisLine={{ stroke: 'var(--border)' }}
                                        interval="preserveStartEnd"
                                        // Neighbouring dates ran together on a 390px phone.
                                        minTickGap={16}
                                    />
                                    <YAxis
                                        domain={['dataMin - 1', 'dataMax + 1']}
                                        tickFormatter={(value: number) =>
                                            intl.formatNumber(value, {
                                                minimumFractionDigits: 1,
                                                maximumFractionDigits: 1,
                                            })
                                        }
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                            fontFamily: 'var(--font-sans)',
                                        }}
                                        tickLine={false}
                                        axisLine={false}
                                        width={40}
                                    />
                                    {/* contentStyle alone leaves recharts' default
                                        near-black label/item text unreadable
                                        against --card in dark mode. */}
                                    <Tooltip
                                        // The cursor is NOT covered by
                                        // contentStyle. Recharts defaults it to a
                                        // hardcoded #ccc, which is a near-white
                                        // slab on the dark card — seen on a real
                                        // hover, not inferred.
                                        cursor={{ fill: 'var(--muted)', stroke: 'var(--border)' }}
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
                                                { id: 'unit.kg' },
                                                { value: Number(value) },
                                            ),
                                            intl.formatMessage({ id: 'progress.weight' }),
                                        ]}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="kg"
                                        stroke="var(--accent)"
                                        strokeWidth={2}
                                        fill="url(#progressWeightArea)"
                                        dot={{ r: 3, fill: 'var(--accent)' }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </>
                )}

                <LogWeightForm />
            </CardContent>
        </Card>
    );
}

export function LogWeightForm() {
    const intl = useIntl();
    const createWeightEntry = useCreateWeightEntry();
    const [weight, setWeight] = useState('');
    const [error, setError] = useState<string | null>(null);

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        const weightKg = Number(weight);
        if (!Number.isFinite(weightKg) || weightKg <= 0) {
            setError(intl.formatMessage({ id: 'progress.weightInvalid' }));
            return;
        }
        try {
            await createWeightEntry.mutateAsync({ weightKg, overwrite: true });
            setWeight('');
        } catch (error) {
            const fallback = intl.formatMessage({ id: 'progress.weightError' });
            if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                setError(error.body?.message || fallback);
            } else {
                setError(fallback);
            }
        }
    };

    return (
        <form
            onSubmit={(e) => void onSubmit(e)}
            className="flex flex-col gap-2 border-t border-border pt-4"
        >
            <Label htmlFor="weightKg" className="flex items-center gap-1.5">
                <Scale size={14} strokeWidth={2} className="text-muted-foreground" />
                <FormattedMessage id="progress.logTodaysWeight" />
            </Label>
            <div className="flex gap-2">
                <Input
                    id="weightKg"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder={intl.formatMessage({ id: 'progress.weightPlaceholder' })}
                    aria-invalid={!!error}
                    aria-describedby={error ? 'weightKg-error' : undefined}
                    value={weight}
                    onChange={(e) => {
                        setWeight(e.target.value);
                    }}
                    className="max-w-32"
                />
                {/* data-testid: the button's only handle is its label, which #219
                    translates. The input above and its error line already carry
                    stable ids (weightKg / weightKg-error) the suite can use. */}
                <Button
                    type="submit"
                    variant="outline"
                    disabled={createWeightEntry.isPending || !weight}
                    data-testid="log-weight-submit"
                >
                    <FormattedMessage
                        id={createWeightEntry.isPending ? 'common.saving' : 'progress.logWeight'}
                    />
                </Button>
            </div>
            {error && (
                <p id="weightKg-error" role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </form>
    );
}

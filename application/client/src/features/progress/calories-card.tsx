import {
    Bar,
    BarChart,
    CartesianGrid,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { UtensilsCrossed } from 'lucide-react';
import { FormattedMessage, FormattedNumber, useIntl } from 'react-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

// Secondary tile (span-4): average calories against target. The weight
// card carries the page's primary treatment, so this stays a smaller chart
// with a smaller numeral — deliberately not the same weight as before.
export function CaloriesCard({
    calorieTrend,
    calorieAxisMax,
    avgCalories,
    target,
    hasAnyLogs,
}: {
    calorieTrend: { day: string; label: string; calories: number }[];
    calorieAxisMax: number;
    avgCalories: number;
    target: number | null;
    hasAnyLogs: boolean;
}) {
    const intl = useIntl();
    return (
        <Card className="lg:col-span-4">
            <CardHeader>
                <CardTitle>
                    <FormattedMessage id="progress.calories" />
                </CardTitle>
            </CardHeader>
            <CardContent>
                {!hasAnyLogs ? (
                    <EmptyState
                        icon={UtensilsCrossed}
                        title={intl.formatMessage({ id: 'progress.noMealsTitle' })}
                        description={intl.formatMessage({ id: 'progress.noMealsBody' })}
                        action={{
                            label: intl.formatMessage({ id: 'progress.logAMeal' }),
                            href: '/log-meal',
                        }}
                        headingLevel={4}
                        testId="progress-meals-empty"
                    />
                ) : (
                    <div className="flex flex-col gap-4">
                        <div>
                            <div className="flex items-baseline gap-2">
                                <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
                                    <FormattedNumber value={avgCalories} />
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    <FormattedMessage id="progress.avgPerDay" />
                                </span>
                            </div>
                            {target !== null && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                    <FormattedMessage
                                        id="progress.targetPerDay"
                                        values={{ target }}
                                    />
                                </p>
                            )}
                        </div>
                        <div className="h-40 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={calorieTrend}
                                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        stroke="var(--border)"
                                        vertical={false}
                                    />
                                    <XAxis
                                        dataKey="label"
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                            fontFamily: 'var(--font-sans)',
                                        }}
                                        tickLine={false}
                                        axisLine={{ stroke: 'var(--border)' }}
                                        interval="preserveStartEnd"
                                    />
                                    {/* The tick used to append "kcal" to every
                                        value, and that one decision caused two
                                        defects that only showed up in a browser.
                                        Measured, both:

                                        1. recharts renders a default tick through
                                           its own <Text>, which re-measures the
                                           string in a hidden span. That span does
                                           not inherit the SVG's DM Sans, so its
                                           widths disagree with the rendered glyphs
                                           — at width={44} and width={64} it wrapped
                                           "2.200 kcal", "1.100 kcal" and "550 kcal"
                                           onto two lines but left "1.650 kcal"
                                           alone. Rendered widths are 53/50/47/45/31
                                           px, so that order is not monotonic in the
                                           real font and no axis width fixes it.
                                        2. Replacing the tick with a plain <text>
                                           (chart-ticks.tsx) stopped the wrapping but
                                           made recharts emit a NON-UNIFORM axis:
                                           0 / 550 / 1.100 / 2.200, with the 1.650
                                           tick dropped. Unequal gridline spacing on
                                           a bar chart misstates the data, which is
                                           worse than the wrap it cured.

                                        Bare numerals are the actual fix: ~35px at
                                        the widest, so nothing wraps, the tick set
                                        stays uniform, and the gutter shrinks from
                                        61px to 44px. The unit is not lost — the two
                                        lines directly above this chart already read
                                        "… kcal/Tag im Schnitt" and "Ziel 2.000
                                        kcal/Tag", so repeating it on five ticks was
                                        five repetitions, not a clarification. */}
                                    <YAxis
                                        domain={[0, calorieAxisMax]}
                                        tick={{
                                            fontSize: 11,
                                            fill: 'var(--muted-foreground)',
                                            fontFamily: 'var(--font-sans)',
                                        }}
                                        tickLine={false}
                                        axisLine={false}
                                        width={44}
                                        tickFormatter={(value: number) => intl.formatNumber(value)}
                                    />
                                    {target !== null && (
                                        <ReferenceLine
                                            y={target}
                                            stroke="var(--muted-foreground)"
                                            strokeDasharray="4 4"
                                            // No text label: the card already
                                            // states "Ziel 2.000 kcal/Tag"
                                            // immediately above this chart, and
                                            // at insideTopRight the duplicate
                                            // landed on top of the tallest bar
                                            // whenever a day approached target.
                                        />
                                    )}
                                    {/* contentStyle alone leaves recharts' default
                                        near-black label/item text, which reads as
                                        black-on-near-black against --card in dark
                                        mode — labelStyle/itemStyle fix that. */}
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
                                        itemStyle={{ color: 'var(--chart-calorie)' }}
                                        formatter={(value) => [
                                            intl.formatMessage(
                                                { id: 'unit.kcal' },
                                                { value: Number(value) },
                                            ),
                                            intl.formatMessage({ id: 'progress.calories' }),
                                        ]}
                                    />
                                    <Bar
                                        dataKey="calories"
                                        fill="var(--chart-calorie)"
                                        radius={[4, 4, 0, 0]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

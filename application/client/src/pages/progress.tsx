import { useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useActiveDietPlan } from '@/hooks/use-active-diet-plan';
import { useMealLogs } from '@/hooks/use-meal-logs';
import { useWeightEntries } from '@/hooks/use-weight-entries';
import { formatShortDate, lastNDays, localDateKey } from '@/lib/date-utils';
import { RANGE_DAYS } from '@/features/progress/range';
import { ChartCardSkeleton, RangeToggle } from '@/features/progress/range-toggle';
import { CaloriesCard } from '@/features/progress/calories-card';
import { WeightCard } from '@/features/progress/weight-card';
import { MacroTable } from '@/features/progress/macro-table';
import type { RangeValue } from '@/features/progress/range';

export default function ProgressPage() {
    const intl = useIntl();
    const dietPlan = useActiveDietPlan();
    const mealLogs = useMealLogs();
    const weightEntries = useWeightEntries();
    const [range, setRange] = useState<RangeValue>('week');
    const rangeDays = RANGE_DAYS[range];

    const calorieTrend = useMemo(() => {
        const days = lastNDays(rangeDays);
        const totals = new Map(days.map((day) => [day, 0]));
        for (const log of mealLogs.data ?? []) {
            const key = localDateKey(new Date(log.loggedAt));
            if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + log.totalCalories);
        }
        return days.map((day) => ({
            day,
            label: formatShortDate(day, intl.locale),
            calories: totals.get(day) ?? 0,
        }));
    }, [mealLogs.data, rangeDays, intl.locale]);

    // Keeps the target reference line on-screen even on a day far under it —
    // otherwise the axis auto-scales to the data alone and renders off-range.
    const calorieAxisMax = useMemo(() => {
        const dataMax = Math.max(0, ...calorieTrend.map((d) => d.calories));
        const target = dietPlan.data?.dailyCalorieTarget ?? 0;
        return Math.ceil((Math.max(dataMax, target) * 1.1) / 100) * 100;
    }, [calorieTrend, dietPlan.data]);

    const avgCalories = useMemo(() => {
        if (calorieTrend.length === 0) return 0;
        return Math.round(
            calorieTrend.reduce((sum, d) => sum + d.calories, 0) / calorieTrend.length,
        );
    }, [calorieTrend]);

    const macroTrend = useMemo(() => {
        const days = lastNDays(rangeDays);
        const totals = new Map(days.map((day) => [day, { protein: 0, carb: 0, fat: 0 }]));
        for (const log of mealLogs.data ?? []) {
            const key = localDateKey(new Date(log.loggedAt));
            const bucket = totals.get(key);
            if (!bucket) continue;
            bucket.protein += log.proteinGrams;
            bucket.carb += log.carbGrams;
            bucket.fat += log.fatGrams;
        }
        return days.map((day) => ({
            day,
            label: formatShortDate(day, intl.locale),
            ...totals.get(day)!,
        }));
    }, [mealLogs.data, rangeDays, intl.locale]);

    const weightTrendAll = useMemo(() => {
        return [...(weightEntries.data ?? [])]
            .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
            .map((entry) => ({
                date: entry.recordedAt,
                label: formatShortDate(localDateKey(new Date(entry.recordedAt)), intl.locale),
                kg: entry.weightKg,
            }));
    }, [weightEntries.data, intl.locale]);

    // "all" already covers the full history, so filtering it again would be
    // a no-op that only costs a second array pass.
    const weightTrend = useMemo(() => {
        if (range === 'all') return weightTrendAll;
        const cutoff = Date.now() - rangeDays * 86_400_000;
        return weightTrendAll.filter((entry) => new Date(entry.date).getTime() >= cutoff);
    }, [weightTrendAll, range, rangeDays]);

    const isLoading = dietPlan.isLoading || mealLogs.isLoading || weightEntries.isLoading;
    const isError = mealLogs.isError || weightEntries.isError;

    const retry = () => {
        void mealLogs.refetch();
        void weightEntries.refetch();
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="font-display text-2xl font-bold text-foreground">
                        <FormattedMessage id="progress.title" />
                    </h1>
                    <p className="mt-1 text-base text-muted-foreground">
                        <FormattedMessage id="progress.subtitle" />
                    </p>
                </div>
                <RangeToggle value={range} onChange={setRange} />
            </div>

            {isLoading && (
                <div className="flex flex-col gap-5">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <ChartCardSkeleton className="lg:col-span-8" hasForm />
                        <ChartCardSkeleton className="lg:col-span-4" />
                    </div>
                    <ChartCardSkeleton className="h-64" />
                </div>
            )}

            {!isLoading && isError && (
                <Card>
                    <CardContent className="pt-6">
                        <EmptyState
                            icon={AlertCircle}
                            title={intl.formatMessage({ id: 'progress.loadErrorTitle' })}
                            description={intl.formatMessage({ id: 'progress.loadErrorBody' })}
                            action={{
                                label: intl.formatMessage({ id: 'common.retry' }),
                                onClick: retry,
                            }}
                            headingLevel={2}
                        />
                    </CardContent>
                </Card>
            )}

            {!isLoading && !isError && (
                <>
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <WeightCard
                            weightTrend={weightTrend}
                            weightTrendAll={weightTrendAll}
                            range={range}
                        />
                        <CaloriesCard
                            calorieTrend={calorieTrend}
                            calorieAxisMax={calorieAxisMax}
                            avgCalories={avgCalories}
                            target={dietPlan.data?.dailyCalorieTarget ?? null}
                            hasAnyLogs={(mealLogs.data?.length ?? 0) > 0}
                        />
                    </div>
                    {(mealLogs.data?.length ?? 0) > 0 && (
                        <MacroTable macroTrend={macroTrend} dietPlan={dietPlan.data ?? null} />
                    )}
                </>
            )}
        </div>
    );
}

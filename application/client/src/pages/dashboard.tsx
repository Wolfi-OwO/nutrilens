import { useMemo, useState } from 'react';
import { Flame, Plus, Salad, Scale, UtensilsCrossed } from 'lucide-react';
import { FormattedMessage, FormattedNumber, useIntl } from 'react-intl';
import { Link } from 'react-router';
import EmptyState from '@/components/ui/empty-state';
import { WaterCard } from '@/components/dashboard/water-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { GettingStartedChecklist } from '@/components/getting-started-checklist';
import { useAuth } from '@/hooks/use-auth';
import { useActiveDietPlan } from '@/hooks/use-active-diet-plan';
import { useDeleteDrink, useLogDrink, useTodaysDrinks } from '@/hooks/use-drink-logs';
import { useDeleteMealLog, useMealLogs } from '@/hooks/use-meal-logs';
import { useWeightEntries } from '@/hooks/use-weight-entries';
import { computeStreak, formatShortDate, isToday, lastNDays, localDateKey } from '@/lib/date-utils';
import {
    MEAL_ORDER,
    WEEK_DAYS,
    greetingId,
    mealTypeOf,
    sortMeals,
} from '@/features/dashboard/model';
import { KeyTile, MacroTile, StatTile } from '@/features/dashboard/tiles';
import { MealSection, SortToggle } from '@/features/dashboard/meal-section';
import type { MealType, SortKey, SortDir } from '@/features/dashboard/model';

export default function DashboardPage() {
    const { user } = useAuth();
    const intl = useIntl();
    const dietPlan = useActiveDietPlan();
    const mealLogs = useMealLogs();
    const weightEntries = useWeightEntries();
    const deleteMeal = useDeleteMealLog();

    const todaysMeals = useMemo(
        () => (mealLogs.data ?? []).filter((log) => isToday(log.loggedAt)),
        [mealLogs.data],
    );

    // Drinks with calories count towards the day exactly like meals do.
    const drinksToday = useTodaysDrinks();
    const drinksKcal = drinksToday.data?.summary.kcal ?? 0;
    const drinksCarbs = drinksToday.data?.summary.carbsG ?? 0;

    const totals = useMemo(
        () =>
            todaysMeals.reduce(
                (acc, meal) => ({
                    calories: acc.calories + meal.totalCalories,
                    protein: acc.protein + meal.proteinGrams,
                    carb: acc.carb + meal.carbGrams,
                    fat: acc.fat + meal.fatGrams,
                }),
                { calories: drinksKcal, protein: 0, carb: drinksCarbs, fat: 0 },
            ),
        [todaysMeals, drinksKcal, drinksCarbs],
    );

    // Per-meal-type kcal split, feeding the capacity bar's segments — reuses
    // mealTypeOf/MEAL_ORDER exactly as the per-type sections below do, so the
    // bar and the list can never disagree about which meal a log belongs to.
    const kcalByType = useMemo(() => {
        const byType = new Map<MealType, number>(MEAL_ORDER.map((t) => [t, 0]));
        for (const meal of todaysMeals) {
            const type = mealTypeOf(meal.loggedAt);
            byType.set(type, (byType.get(type) ?? 0) + meal.totalCalories);
        }
        return byType;
    }, [todaysMeals]);

    const streak = useMemo(
        () =>
            computeStreak((mealLogs.data ?? []).map((log) => localDateKey(new Date(log.loggedAt)))),
        [mealLogs.data],
    );

    const latestWeightKg = useMemo(() => {
        const entries = weightEntries.data ?? [];
        if (entries.length === 0) return null;
        return [...entries].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt)).at(-1)!
            .weightKg;
    }, [weightEntries.data]);

    // Zero-filled window over the last seven days, oldest first — gap days
    // count as 0 so the sparkline stays anchored to the full week.
    const weekTrend = useMemo(() => {
        const days = lastNDays(WEEK_DAYS);
        const totalsByDay = new Map(days.map((day) => [day, 0]));
        for (const log of mealLogs.data ?? []) {
            const key = localDateKey(new Date(log.loggedAt));
            if (totalsByDay.has(key)) {
                totalsByDay.set(key, (totalsByDay.get(key) ?? 0) + log.totalCalories);
            }
        }
        return days.map((day) => ({
            day,
            label: formatShortDate(day, intl.locale),
            calories: totalsByDay.get(day) ?? 0,
        }));
    }, [mealLogs.data, intl.locale]);

    const isLoading = dietPlan.isLoading || mealLogs.isLoading;
    const isError = dietPlan.isError || mealLogs.isError;

    // Hydration is derived from what was actually drunk (server-side, so it is the same on
    // every device); a glass is 250 ml of water-equivalent. The +/- buttons stay one tap.
    const drinks = useTodaysDrinks();
    const logDrink = useLogDrink();
    const deleteDrink = useDeleteDrink();
    const waterGlasses = Math.min(8, Math.round((drinks.data?.summary.hydrationMl ?? 0) / 250));
    const addGlass = () => logDrink.mutate({ drinkType: 'water', volumeMl: 250 });
    const removeGlass = () => {
        const last = drinks.data?.items.at(-1);
        if (last) deleteDrink.mutate(last.id);
    };

    const [sortKey, setSortKey] = useState<SortKey>('time');
    const [sortDir, setSortDir] = useState<SortDir>('asc');

    const toggleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortDir('asc');
        }
    };

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h1 className="font-display text-2xl font-bold text-foreground">
                    <FormattedMessage
                        id={greetingId()}
                        values={{ name: user?.displayName.split(' ')[0] ?? '' }}
                    />
                </h1>
                <p className="mt-1 text-base text-muted-foreground">
                    <FormattedMessage id="dashboard.subtitle" />
                </p>
            </div>

            {user && !isLoading && !isError && !weightEntries.isLoading ? (
                <GettingStartedChecklist
                    userId={user.id}
                    hasPlan={Boolean(dietPlan.data)}
                    hasMeal={(mealLogs.data ?? []).length > 0}
                    hasWeight={(weightEntries.data ?? []).length > 0}
                />
            ) : null}

            {/* Skeletons mirroring the bento below: key tile + macro tile,
                then the four dense stat tiles — the real grid renders only
                once both queries have data, so no skeleton ever shares the
                page with content. */}
            {isLoading && !isError && (
                <div className="flex flex-col gap-5">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <Card className="lg:col-span-7">
                            <CardContent className="flex flex-col gap-5 pt-6">
                                <Skeleton className="h-16 w-40" />
                                <Skeleton className="h-3 w-full rounded-full" />
                                <Skeleton className="h-28 w-full rounded-lg" />
                            </CardContent>
                        </Card>
                        <Card className="lg:col-span-5">
                            <CardContent className="flex flex-col gap-4 pt-6">
                                <Skeleton className="h-8 w-full rounded-full" />
                                <Skeleton className="h-8 w-full rounded-full" />
                                <Skeleton className="h-8 w-full rounded-full" />
                            </CardContent>
                        </Card>
                    </div>
                    <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:items-start lg:grid-cols-[1.6fr_1fr_1fr_1fr] [&>:first-child]:col-span-3 lg:[&>:first-child]:col-span-1">
                        {[0, 1, 2, 3].map((i) => (
                            <Card key={i}>
                                <CardContent className="flex flex-col gap-2 p-4">
                                    <Skeleton className="h-4 w-16" />
                                    <Skeleton className="h-7 w-20" />
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            )}

            {isError && !isLoading && (
                <Card>
                    <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                        <p className="text-base text-muted-foreground">
                            <FormattedMessage id="dashboard.loadError" />
                        </p>
                        <Button
                            variant="outline"
                            onClick={() => {
                                void dietPlan.refetch();
                                void mealLogs.refetch();
                            }}
                        >
                            <FormattedMessage id="common.retry" />
                        </Button>
                    </CardContent>
                </Card>
            )}

            {!isLoading && !isError && !dietPlan.data && (
                <Card>
                    <CardHeader>
                        <CardTitle>
                            <FormattedMessage id="dashboard.setUpPlanTitle" />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                        <p className="text-base text-muted-foreground">
                            <FormattedMessage id="dashboard.setUpPlanBody" />
                        </p>
                        <Button asChild className="w-fit">
                            <Link to="/plan">
                                <FormattedMessage id="dashboard.createPlan" />
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            )}

            {!isLoading && !isError && dietPlan.data && (
                <div className="flex flex-col gap-5">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        <KeyTile
                            consumed={totals.calories}
                            target={dietPlan.data.dailyCalorieTarget}
                            mealCount={todaysMeals.length}
                            kcalByType={kcalByType}
                            drinksKcal={drinksKcal}
                            trend={weekTrend}
                            hasAnyLogsEver={(mealLogs.data?.length ?? 0) > 0}
                        />
                        <MacroTile
                            protein={totals.protein}
                            proteinTarget={dietPlan.data.proteinTargetGrams}
                            carb={totals.carb}
                            carbTarget={dietPlan.data.carbTargetGrams}
                            fat={totals.fat}
                            fatTarget={dietPlan.data.fatTargetGrams}
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:items-start lg:grid-cols-[1.6fr_1fr_1fr_1fr] [&>:first-child]:col-span-3 lg:[&>:first-child]:col-span-1">
                        <WaterCard
                            glasses={waterGlasses}
                            onAdd={addGlass}
                            onRemove={removeGlass}
                            target={8}
                            {...(drinks.data ? { summary: drinks.data.summary } : {})}
                            onLogDrink={(drinkType, volumeMl) =>
                                logDrink.mutate({ drinkType, volumeMl })
                            }
                        />
                        <StatTile
                            titleId="dashboard.streakTile"
                            icon={Flame}
                            iconClassName="bg-chart-fat/15 text-chart-fat"
                        >
                            <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                                {streak > 0 ? (
                                    <FormattedMessage
                                        id="dashboard.streakTileValue"
                                        values={{ count: streak }}
                                    />
                                ) : (
                                    <FormattedMessage id="dashboard.streakTileEmpty" />
                                )}
                            </span>
                        </StatTile>
                        <StatTile
                            titleId="dashboard.weightTile"
                            icon={Scale}
                            iconClassName="bg-primary/10 text-primary-strong"
                        >
                            {latestWeightKg === null ? (
                                <span className="text-sm text-muted-foreground">
                                    <FormattedMessage id="dashboard.weightTileEmpty" />
                                </span>
                            ) : (
                                <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                                    <FormattedMessage
                                        id="unit.kg"
                                        values={{ value: Number(latestWeightKg.toFixed(1)) }}
                                    />
                                </span>
                            )}
                        </StatTile>
                        <StatTile
                            titleId="dashboard.mealsTile"
                            icon={UtensilsCrossed}
                            iconClassName="bg-accent/10 text-accent"
                        >
                            {/* Bare count. The tile title already reads
                                "MAHLZEITEN HEUTE", so "4 Mahlzeiten" repeated the
                                noun -- and at 320px the two-column grid gives this
                                tile ~148px, where the phrase wrapped and ran into
                                the tile's right edge. The sibling tiles state a
                                value plus a unit the title does not already carry
                                ("7 Tage" under SERIE, "76,8 kg" under GEWICHT). */}
                            <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                                <FormattedNumber value={todaysMeals.length} />
                            </span>
                        </StatTile>
                    </div>
                </div>
            )}

            {!isLoading && !isError && (
                <section aria-labelledby="today-meals-heading">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2
                                id="today-meals-heading"
                                className="font-display text-lg font-bold text-foreground"
                            >
                                <FormattedMessage id="dashboard.todaysMeals" />
                            </h2>
                            {/* The empty state below already says nothing is logged, so the
                                subtitle only appears once there is something to sum up. */}
                            {todaysMeals.length > 0 && (
                                <p className="mt-0.5 text-base text-muted-foreground">
                                    <FormattedMessage
                                        id="dashboard.todaySummary"
                                        values={{
                                            count: todaysMeals.length,
                                            calories: totals.calories,
                                        }}
                                    />
                                </p>
                            )}
                        </div>
                        {/* flex-wrap: the sort group plus "Mahlzeit hinzufügen"
                            measured 340px wide against a 320px viewport in
                            German, and this row is the only thing on the
                            dashboard that pushed the page into horizontal
                            scroll besides the header. */}
                        <div className="flex flex-wrap items-center gap-2">
                            {todaysMeals.length > 1 && (
                                <div
                                    role="group"
                                    aria-label={intl.formatMessage({
                                        id: 'dashboard.sortTimeLabel',
                                    })}
                                    className="inline-flex gap-1 rounded-full border border-border bg-card p-1"
                                >
                                    <SortToggle
                                        active={sortKey === 'time'}
                                        dir={sortDir}
                                        onClick={() => toggleSort('time')}
                                        labelId="dashboard.sortTimeLabel"
                                        ascId="dashboard.sortTimeAsc"
                                        descId="dashboard.sortTimeDesc"
                                    />
                                    <SortToggle
                                        active={sortKey === 'calories'}
                                        dir={sortDir}
                                        onClick={() => toggleSort('calories')}
                                        labelId="macro.calories"
                                        ascId="dashboard.sortCaloriesAsc"
                                        descId="dashboard.sortCaloriesDesc"
                                    />
                                </div>
                            )}
                            <Button asChild variant="outline" size="sm" className="gap-1.5">
                                <Link to="/log-meal">
                                    <Plus size={16} strokeWidth={2} />
                                    <FormattedMessage id="dashboard.addMeal" />
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {todaysMeals.length === 0 && (
                        <EmptyState
                            icon={Salad}
                            title={intl.formatMessage({ id: 'dashboard.emptyTitle' })}
                            description={intl.formatMessage({ id: 'dashboard.emptyBody' })}
                            action={{
                                label: intl.formatMessage({ id: 'dashboard.emptyAction' }),
                                href: '/log-meal',
                            }}
                            variant="illustrated"
                        />
                    )}

                    {todaysMeals.length > 0 && (
                        <div className="flex flex-col gap-4">
                            {MEAL_ORDER.map((type) => {
                                const meals = sortMeals(
                                    todaysMeals.filter(
                                        (meal) => mealTypeOf(meal.loggedAt) === type,
                                    ),
                                    sortKey,
                                    sortDir,
                                );
                                if (meals.length === 0) return null;
                                const kcal = meals.reduce(
                                    (sum, meal) => sum + meal.totalCalories,
                                    0,
                                );
                                return (
                                    <MealSection
                                        key={type}
                                        type={type}
                                        meals={meals}
                                        kcal={kcal}
                                        onDelete={(id) => deleteMeal.mutate(id)}
                                        deletePending={deleteMeal.isPending}
                                    />
                                );
                            })}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}

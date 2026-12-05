import { useMemo } from 'react';
import { Activity, Beef, CalendarDays, Droplet, Flame, UtensilsCrossed, Wheat } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { FormattedMessage, FormattedNumber, useIntl } from 'react-intl';
import { MacroBar } from '@/components/dashboard/macro-bar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMealLogs } from '@/hooks/use-meal-logs';
import { computeStreak, localDateKey } from '@/lib/date-utils';
import type { PublicUser } from '@/types/api';
import { formatDate } from './helpers';

// One hairline-divided strip instead of four separate stat cards — reads as
// a print nutrition-label block rather than a row of identical dashboard
// tiles, and gives each figure room to be a proper font-display number.
export function StatStrip({
    items,
}: {
    items: {
        icon: LucideIcon;
        key: string;
        label: string;
        value: React.ReactNode;
        detail?: string;
    }[];
}) {
    return (
        <Card>
            <div className="flex flex-col divide-y divide-border sm:flex-row sm:divide-x sm:divide-y-0">
                {items.map((item) => (
                    <div key={item.key} className="flex-1 px-5 py-5">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <item.icon size={14} strokeWidth={2} />
                            <p className="text-xs font-semibold tracking-wide uppercase">
                                {item.label}
                            </p>
                        </div>
                        <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-foreground">
                            {item.value}
                        </p>
                        {item.detail && (
                            <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                        )}
                    </div>
                ))}
            </div>
        </Card>
    );
}

export function StatsLoadingSkeleton() {
    return (
        <div className="flex flex-col gap-4">
            <Card>
                <div className="flex flex-col divide-y divide-border sm:flex-row sm:divide-x sm:divide-y-0">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="flex-1 space-y-2 px-5 py-5">
                            <Skeleton className="h-3.5 w-20" />
                            <Skeleton className="h-7 w-16" />
                        </div>
                    ))}
                </div>
            </Card>
            <Card>
                <CardHeader>
                    <Skeleton className="h-5 w-40" />
                </CardHeader>
                <CardContent className="space-y-3">
                    <Skeleton className="h-8 w-full rounded-full" />
                    <Skeleton className="h-8 w-full rounded-full" />
                    <Skeleton className="h-8 w-full rounded-full" />
                </CardContent>
            </Card>
        </div>
    );
}

export function StatsSection({ user }: { user: PublicUser }) {
    const intl = useIntl();
    const mealLogs = useMealLogs();

    const streak = useMemo(
        () =>
            computeStreak((mealLogs.data ?? []).map((log) => localDateKey(new Date(log.loggedAt)))),
        [mealLogs.data],
    );

    // "Last 30 days" caps at how old the account actually is, so a
    // brand-new account doesn't get its daily average diluted by days
    // before it existed.
    const windowDays = useMemo(() => {
        const accountAgeDays =
            Math.floor((Date.now() - new Date(user.createdAt).getTime()) / 86_400_000) + 1;
        return Math.min(30, Math.max(1, accountAgeDays));
    }, [user.createdAt]);

    const recentTotals = useMemo(() => {
        const cutoff = Date.now() - windowDays * 86_400_000;
        return (mealLogs.data ?? [])
            .filter((log) => new Date(log.loggedAt).getTime() >= cutoff)
            .reduce(
                (acc, log) => ({
                    calories: acc.calories + log.totalCalories,
                    protein: acc.protein + log.proteinGrams,
                    carb: acc.carb + log.carbGrams,
                    fat: acc.fat + log.fatGrams,
                }),
                { calories: 0, protein: 0, carb: 0, fat: 0 },
            );
    }, [mealLogs.data, windowDays]);

    if (mealLogs.isLoading) return <StatsLoadingSkeleton />;

    if (mealLogs.isError) {
        return (
            <Card>
                <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                    <p className="text-base text-muted-foreground">
                        <FormattedMessage id="profile.statsError" />
                    </p>
                    <Button variant="outline" size="sm" onClick={() => void mealLogs.refetch()}>
                        <FormattedMessage id="common.retry" />
                    </Button>
                </CardContent>
            </Card>
        );
    }

    const avgCalories = Math.round(recentTotals.calories / windowDays);
    const avgProtein = recentTotals.protein / windowDays;
    const avgCarb = recentTotals.carb / windowDays;
    const avgFat = recentTotals.fat / windowDays;
    // Share of intake by weight (grams), not calorie-weighted — reusing
    // MacroBar's consumed/target ratio for a proportion, not a real target,
    // is a deliberate stretch of an existing component rather than a new one.
    const totalMacroGrams = avgProtein + avgCarb + avgFat;

    return (
        <div className="flex flex-col gap-4">
            <StatStrip
                items={[
                    {
                        icon: CalendarDays,
                        key: 'memberSince',
                        label: intl.formatMessage({ id: 'profile.memberSince' }),
                        value: formatDate(user.createdAt, intl),
                    },
                    {
                        icon: UtensilsCrossed,
                        key: 'mealsLogged',
                        label: intl.formatMessage({ id: 'profile.mealsLogged' }),
                        value: <FormattedNumber value={mealLogs.data?.length ?? 0} />,
                    },
                    {
                        icon: Flame,
                        key: 'streak',
                        label: intl.formatMessage({ id: 'profile.currentStreak' }),
                        value: intl.formatMessage({ id: 'profile.streakValue' }, { count: streak }),
                    },
                    {
                        icon: Activity,
                        key: 'avgCalories',
                        label: intl.formatMessage(
                            { id: 'profile.avgCalories' },
                            { days: windowDays },
                        ),
                        value:
                            avgCalories > 0
                                ? intl.formatMessage({ id: 'unit.kcal' }, { value: avgCalories })
                                : intl.formatMessage({ id: 'profile.noValue' }),
                    },
                ]}
            />

            <Card>
                <CardHeader>
                    <CardTitle>
                        <FormattedMessage id="profile.avgMacroSplit" />
                    </CardTitle>
                    <CardDescription>
                        <FormattedMessage id="profile.lastNDays" values={{ count: windowDays }} />
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {totalMacroGrams === 0 ? (
                        <p className="py-2 text-center text-base text-muted-foreground">
                            <FormattedMessage id="profile.noMacroSplitYet" />
                        </p>
                    ) : (
                        <div className="space-y-3">
                            <MacroBar
                                labelId="macro.protein"
                                icon={Beef}
                                consumed={avgProtein}
                                target={totalMacroGrams}
                                barClassName="bg-chart-protein"
                                iconClassName="bg-chart-protein/15 text-chart-protein"
                            />
                            <MacroBar
                                labelId="macro.carbs"
                                icon={Wheat}
                                consumed={avgCarb}
                                target={totalMacroGrams}
                                barClassName="bg-chart-carb"
                                iconClassName="bg-chart-carb/15 text-chart-carb"
                            />
                            <MacroBar
                                labelId="macro.fat"
                                icon={Droplet}
                                consumed={avgFat}
                                target={totalMacroGrams}
                                barClassName="bg-chart-fat"
                                iconClassName="bg-chart-fat/15 text-chart-fat"
                            />
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

import { FormattedMessage } from 'react-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

// Legend dot for the per-day distribution bars below — a colour-only key
// would be a WCAG 1.4.1 miss on its own, but here it's paired with the
// macro name text right next to it, same pattern as CapacityBar's legend
// on the dashboard.
export function DistributionLegend() {
    return (
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-chart-protein" aria-hidden="true" />
                <FormattedMessage id="macro.protein" />
            </span>
            <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-chart-carb" aria-hidden="true" />
                <FormattedMessage id="macro.carbs" />
            </span>
            <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-chart-fat" aria-hidden="true" />
                <FormattedMessage id="macro.fat" />
            </span>
        </div>
    );
}

// Non-recharts stacked bar (index.css's .over-target/.seg-seam were built
// for exactly this case): each day's protein/carb/fat *proportion*, not a
// vs-target comparison, so the seam is what separates the three hues —
// measured as low as 1.11:1 against each other without it.
export function DistributionBar({
    protein,
    carb,
    fat,
}: {
    protein: number;
    carb: number;
    fat: number;
}) {
    const total = protein + carb + fat;
    if (total <= 0) {
        return <div className="h-2 w-24 rounded-full bg-muted" aria-hidden="true" />;
    }
    const segments = [
        { key: 'protein', pct: (protein / total) * 100, className: 'bg-chart-protein' },
        { key: 'carb', pct: (carb / total) * 100, className: 'bg-chart-carb' },
        { key: 'fat', pct: (fat / total) * 100, className: 'bg-chart-fat' },
    ].filter((s) => s.pct > 0);
    return (
        <div
            className="seg-seam flex h-2 w-10 overflow-hidden sm:w-24 rounded-full"
            aria-hidden="true"
        >
            {segments.map((s) => (
                <div
                    key={s.key}
                    className={cn('h-full', s.className)}
                    style={{ width: `${String(s.pct)}%` }}
                />
            ))}
        </div>
    );
}

// A macro value that exceeds the active plan's target is never coloured
// alone (WCAG 1.4.1) — bold carries the second channel, matching the
// dashboard's hatch-fill treatment for the same "über Ziel" concept.
export function macroCellClassName(value: number, target: number | null): string {
    return cn(
        'whitespace-nowrap text-right text-sm tabular-nums text-foreground',
        target !== null && value > target && 'font-bold text-destructive-strong',
    );
}

// Full-width per-day macro table (span-12): the plan's stacked recharts bar
// chart is replaced entirely by this table — dense, sortable-by-nothing-
// but-inherently-ordered-by-day, with the distribution bar carrying the
// same visual read a stacked bar chart would, without needing the recharts
// stacked-bar seam fix (that fix lands in .seg-seam here instead, per
// index.css's own "non-recharts case" note).
export function MacroTable({
    macroTrend,
    dietPlan,
}: {
    macroTrend: { day: string; label: string; protein: number; carb: number; fat: number }[];
    dietPlan: {
        proteinTargetGrams: number;
        carbTargetGrams: number;
        fatTargetGrams: number;
    } | null;
}) {
    const hasData = macroTrend.some((d) => d.protein + d.carb + d.fat > 0);
    const proteinTarget = dietPlan?.proteinTargetGrams ?? null;
    const carbTarget = dietPlan?.carbTargetGrams ?? null;
    const fatTarget = dietPlan?.fatTargetGrams ?? null;

    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-4">
                <CardTitle>
                    <FormattedMessage id="progress.macros" />
                </CardTitle>
                {hasData && <DistributionLegend />}
            </CardHeader>
            <CardContent>
                {!hasData ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        <FormattedMessage id="progress.macroTableEmpty" />
                    </p>
                ) : (
                    <div className="max-h-[26rem] overflow-y-auto rounded-lg border border-border">
                        <Table className="[&_td]:px-2 [&_td]:whitespace-nowrap [&_th]:px-2 sm:[&_td]:px-4 sm:[&_th]:px-4">
                            <TableHeader className="sticky top-0 bg-card">
                                <TableRow>
                                    <TableHead>
                                        <FormattedMessage id="progress.colDate" />
                                    </TableHead>
                                    <TableHead className="text-right">
                                        <FormattedMessage id="macro.protein" />
                                    </TableHead>
                                    <TableHead className="text-right">
                                        <FormattedMessage id="macro.carbs" />
                                    </TableHead>
                                    <TableHead className="text-right">
                                        <FormattedMessage id="macro.fat" />
                                    </TableHead>
                                    <TableHead className="hidden min-[420px]:table-cell">
                                        <FormattedMessage id="progress.colDistribution" />
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {macroTrend.map((day) => (
                                    <TableRow key={day.day}>
                                        <TableCell className="whitespace-nowrap text-sm text-foreground">
                                            {day.label}
                                        </TableCell>
                                        <TableCell
                                            className={macroCellClassName(
                                                day.protein,
                                                proteinTarget,
                                            )}
                                        >
                                            {day.protein > (proteinTarget ?? Infinity) && (
                                                <span className="sr-only">
                                                    <FormattedMessage id="progress.overTarget" />{' '}
                                                </span>
                                            )}
                                            <FormattedMessage
                                                id="unit.grams"
                                                values={{ value: Math.round(day.protein) }}
                                            />
                                        </TableCell>
                                        <TableCell
                                            className={macroCellClassName(day.carb, carbTarget)}
                                        >
                                            {day.carb > (carbTarget ?? Infinity) && (
                                                <span className="sr-only">
                                                    <FormattedMessage id="progress.overTarget" />{' '}
                                                </span>
                                            )}
                                            <FormattedMessage
                                                id="unit.grams"
                                                values={{ value: Math.round(day.carb) }}
                                            />
                                        </TableCell>
                                        <TableCell
                                            className={macroCellClassName(day.fat, fatTarget)}
                                        >
                                            {day.fat > (fatTarget ?? Infinity) && (
                                                <span className="sr-only">
                                                    <FormattedMessage id="progress.overTarget" />{' '}
                                                </span>
                                            )}
                                            <FormattedMessage
                                                id="unit.grams"
                                                values={{ value: Math.round(day.fat) }}
                                            />
                                        </TableCell>
                                        <TableCell className="hidden min-[420px]:table-cell">
                                            <DistributionBar
                                                protein={day.protein}
                                                carb={day.carb}
                                                fat={day.fat}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

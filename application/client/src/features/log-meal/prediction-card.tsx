import { FormattedMessage } from 'react-intl';
import { AlertTriangle, Aperture, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { PerHundredGramMacros, PhotoPrediction } from '@/types/api';
import { formatLabel } from '@/features/log-meal/form-model';
import { ConfidenceBar, NutrientStat } from '@/features/log-meal/parts';

export function PredictionCard({
    predictions,
    topPrediction,
    topMacros,
    predictionsLowConfidence,
    applyPrediction,
}: {
    predictions: PhotoPrediction[];
    topPrediction: PhotoPrediction;
    topMacros: PerHundredGramMacros | null;
    predictionsLowConfidence: boolean;
    applyPrediction: (prediction: PhotoPrediction) => void;
}) {
    return (
        <div
            className={cn(
                'rounded-2xl border p-5 sm:p-6',
                predictionsLowConfidence
                    ? 'border-destructive/30 bg-destructive/5'
                    : 'lens-glow border-accent/30 bg-accent/5',
            )}
        >
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                    <Aperture size={16} strokeWidth={2} aria-hidden="true" />
                    <h2 className="text-xs font-semibold text-muted-foreground">
                        <FormattedMessage id="logMeal.aiIdentified" />
                    </h2>
                </div>
                <Badge
                    variant={predictionsLowConfidence ? 'danger' : 'success'}
                    className="shrink-0 text-2xs"
                >
                    {predictionsLowConfidence ? (
                        <AlertTriangle size={12} strokeWidth={2.25} aria-hidden="true" />
                    ) : (
                        <CheckCircle2 size={12} strokeWidth={2.25} aria-hidden="true" />
                    )}
                    <FormattedMessage
                        id={predictionsLowConfidence ? 'logMeal.confidence' : 'logMeal.confident'}
                        values={{ percent: topPrediction.confidence }}
                    />
                </Badge>
            </div>

            <p className="mt-3 font-display text-xl font-bold text-foreground">
                {formatLabel(topPrediction.label)}
            </p>

            {predictionsLowConfidence ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="flex items-center gap-1.5 text-sm text-destructive">
                        <AlertTriangle
                            size={14}
                            strokeWidth={2}
                            className="shrink-0"
                            aria-hidden="true"
                        />
                        <FormattedMessage id="logMeal.lowConfidence" />
                    </p>
                    <button
                        type="button"
                        onClick={() => applyPrediction(topPrediction)}
                        className="text-sm font-semibold text-accent underline underline-offset-2 hover:text-accent/80"
                    >
                        <FormattedMessage id="logMeal.useItAnyway" />
                    </button>
                </div>
            ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                    <FormattedMessage id="logMeal.filledIn" />
                </p>
            )}

            {topMacros && (
                <dl className="mt-4 grid grid-cols-4 gap-2">
                    <NutrientStat
                        labelId="logMeal.nutrient.cal"
                        value={topMacros.calories}
                        colorClass="bg-chart-calorie"
                    />
                    <NutrientStat
                        labelId="macro.protein"
                        value={topMacros.proteinGrams}
                        unit="g"
                        colorClass="bg-chart-protein"
                    />
                    <NutrientStat
                        labelId="macro.carbs"
                        value={topMacros.carbGrams}
                        unit="g"
                        colorClass="bg-chart-carb"
                    />
                    <NutrientStat
                        labelId="macro.fat"
                        value={topMacros.fatGrams}
                        unit="g"
                        colorClass="bg-chart-fat"
                    />
                </dl>
            )}

            {predictions.slice(1).some((p) => Math.round(p.confidence * 100) > 0) && (
                <div className="mt-5">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">
                        <FormattedMessage id="logMeal.notQuiteRight" />
                    </p>
                    <ul className="flex flex-col gap-1.5">
                        {predictions.slice(1).filter((p) => Math.round(p.confidence * 100) > 0).map((prediction) => (
                            <li key={prediction.label}>
                                <button
                                    type="button"
                                    onClick={() => applyPrediction(prediction)}
                                    className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:border-accent/50"
                                >
                                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                                        {formatLabel(prediction.label)}
                                    </span>
                                    <ConfidenceBar confidence={prediction.confidence} />
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

import { FormattedMessage, useIntl } from 'react-intl';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { RANGE_OPTIONS } from './range';
import type { RangeValue } from './range';

export function RangeToggle({
    value,
    onChange,
}: {
    value: RangeValue;
    onChange: (value: RangeValue) => void;
}) {
    const intl = useIntl();
    return (
        <div
            role="group"
            aria-label={intl.formatMessage({ id: 'progress.range' })}
            className="inline-flex w-fit gap-1 rounded-full border border-border bg-card p-1"
        >
            {RANGE_OPTIONS.map((option) => (
                <button
                    key={option}
                    type="button"
                    aria-pressed={value === option}
                    onClick={() => {
                        onChange(option);
                    }}
                    className={cn(
                        'rounded-full px-3.5 py-1.5 pointer-coarse:min-h-[40px] text-sm font-medium transition-colors',
                        value === option
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                >
                    <FormattedMessage id={`progress.range.${option}`} />
                </button>
            ))}
        </div>
    );
}

export function ChartCardSkeleton({
    className,
    hasForm = false,
}: {
    className?: string;
    hasForm?: boolean;
}) {
    return (
        <Card className={className}>
            <CardHeader>
                <Skeleton className="h-5 w-20" />
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <Skeleton className="h-9 w-28" />
                <Skeleton className="h-40 w-full rounded-lg" />
                {hasForm && (
                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                        <Skeleton className="h-3 w-32" />
                        <div className="flex gap-2">
                            <Skeleton className="h-11 pointer-coarse:min-h-[44px] w-32 rounded-md" />
                            <Skeleton className="h-11 pointer-coarse:min-h-[44px] w-24 rounded-md" />
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

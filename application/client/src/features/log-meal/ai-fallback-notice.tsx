import { FormattedMessage } from 'react-intl';
import { ImageOff, WifiOff } from 'lucide-react';

import type { AiFallbackReason } from './form-model';

export function AiFallbackNotice({ aiFallbackReason }: { aiFallbackReason: AiFallbackReason }) {
    return (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/60 px-4 py-3">
            <span className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true">
                {aiFallbackReason === 'unreachable' ? (
                    <WifiOff size={18} strokeWidth={2} />
                ) : (
                    <ImageOff size={18} strokeWidth={2} />
                )}
            </span>
            <div>
                <p className="text-sm font-medium text-foreground">
                    <FormattedMessage
                        id={
                            aiFallbackReason === 'unreachable'
                                ? 'logMeal.fallback.unreachableTitle'
                                : 'logMeal.fallback.notRecognizedTitle'
                        }
                    />
                </p>
                <p className="text-sm text-muted-foreground">
                    <FormattedMessage
                        id={
                            aiFallbackReason === 'unreachable'
                                ? 'logMeal.fallback.unreachableBody'
                                : 'logMeal.fallback.notRecognizedBody'
                        }
                    />
                </p>
            </div>
        </div>
    );
}

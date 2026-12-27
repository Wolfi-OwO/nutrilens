import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link } from 'react-router';

import { cn } from '@/lib/utils';

function storageKey(userId: string): string {
    return `nutrilens_checklist_dismissed_${userId}`;
}

function readDismissed(userId: string): boolean {
    try {
        return localStorage.getItem(storageKey(userId)) === '1';
    } catch {
        return false;
    }
}

interface Props {
    userId: string;
    hasPlan: boolean;
    hasMeal: boolean;
    hasWeight: boolean;
}

/**
 * A checklist next to the tour: it lets people start anywhere and ticks itself from what is actually
 * stored, so there is no separate progress flag that can drift from the data.
 */
export function GettingStartedChecklist({ userId, hasPlan, hasMeal, hasWeight }: Props) {
    const intl = useIntl();
    const [hidden, setHidden] = useState(() => readDismissed(userId));
    const steps = [
        { id: 'plan', to: '/plan', done: hasPlan },
        { id: 'meal', to: '/log-meal', done: hasMeal },
        { id: 'weight', to: '/progress', done: hasWeight },
    ];
    const finished = steps.filter((s) => s.done).length;
    if (hidden || finished === steps.length) return null;
    const close = () => {
        try {
            localStorage.setItem(storageKey(userId), '1');
        } catch {
            /* the checklist simply returns on the next visit */
        }
        setHidden(true);
    };
    return (
        <section
            aria-labelledby="checklist-title"
            className="rounded-xl border border-border bg-card p-4"
        >
            <header className="flex items-center gap-3">
                <h2 id="checklist-title" className="flex-1 font-display text-base font-semibold">
                    <FormattedMessage id="checklist.title" />
                </h2>
                <span className="text-sm tabular-nums text-muted-foreground">
                    <FormattedMessage
                        id="checklist.progress"
                        values={{ done: finished, total: steps.length }}
                    />
                </span>
                <button
                    type="button"
                    onClick={close}
                    aria-label={intl.formatMessage({ id: 'checklist.hide' })}
                    className="rounded-md p-1 text-muted-foreground hover:text-foreground"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            </header>
            <ol className="mt-3 grid gap-3">
                {steps.map((s) => (
                    <li key={s.id}>
                        <Link to={s.to} className="flex items-start gap-3">
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'mt-0.5 grid size-5 flex-none place-items-center rounded-full border transition-colors',
                                    s.done
                                        ? 'border-success bg-success text-success-foreground'
                                        : 'border-border',
                                )}
                            >
                                {s.done ? <Check className="size-3" /> : null}
                            </span>
                            <span className="grid gap-0.5">
                                <span
                                    className={cn(
                                        'text-sm font-medium',
                                        s.done && 'text-muted-foreground line-through',
                                    )}
                                >
                                    <FormattedMessage id={`checklist.${s.id}.title`} />
                                    {s.done ? (
                                        <span className="sr-only">
                                            {' '}
                                            (<FormattedMessage id="checklist.done" />)
                                        </span>
                                    ) : null}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    <FormattedMessage id={`checklist.${s.id}.hint`} />
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ol>
        </section>
    );
}

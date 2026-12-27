import { cn } from '@/lib/utils';

const CORNERS = [
    'top-[var(--vf-inset)] left-[var(--vf-inset)] rounded-tl-md border-t-2 border-l-2',
    'top-[var(--vf-inset)] right-[var(--vf-inset)] rounded-tr-md border-t-2 border-r-2',
    'bottom-[var(--vf-inset)] left-[var(--vf-inset)] rounded-bl-md border-b-2 border-l-2',
    'right-[var(--vf-inset)] bottom-[var(--vf-inset)] rounded-br-md border-r-2 border-b-2',
];

/**
 * The four viewfinder brackets that mark "the lens is looking at this". Decorative; the parent has to be positioned.
 */
export function Viewfinder({ className }: { className?: string }) {
    return CORNERS.map((corner) => (
        <span
            key={corner}
            aria-hidden="true"
            className={cn(
                'pointer-events-none absolute h-6 w-6 border-accent [--vf-inset:0.75rem]',
                corner,
                className,
            )}
        />
    ));
}

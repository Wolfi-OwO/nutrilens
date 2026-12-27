import { useLayoutEffect, useRef } from 'react';

/**
 * Counts the element's text up from zero to `target` once. The final value is what React renders, so reduced motion,
 * no script frames and screen readers that read late all get the real number; the frames are written straight to the
 * node to avoid a re-render per frame.
 */
export function useCountUp(target: number, delayMs: number, durationMs = 900) {
    const ref = useRef<HTMLSpanElement>(null);
    // Before paint, so the final number is never shown first and then reset to 0.
    useLayoutEffect(() => {
        const node = ref.current;
        if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let frame = 0;
        const start = performance.now() + delayMs;
        const tick = (now: number) => {
            const t = Math.min(Math.max((now - start) / durationMs, 0), 1);
            node.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        node.textContent = '0';
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            node.textContent = String(target);
        };
    }, [target, delayMs, durationMs]);
    return ref;
}

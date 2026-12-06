import { Link } from 'react-router';
import { LensScene } from '@/components/lens-scene';

// Re-decided against Werkbank, not carried over by inertia: the asymmetric
// 2fr/3fr SPLIT itself survives — "unequal bento spans" is Werkbank's own
// vocabulary for a layout, so a lopsided two-column grid is already on
// direction — but everything INSIDE this panel was the previous editorial
// direction's device (a blurred colour orb, a pulsing "lens" of concentric
// circles) and reads soft/organic where Werkbank reads engineered/dense. It
// is re-skinned below: no blur, no glow, no pulse. See login.tsx/register.tsx
// for the full grid-split reasoning.
//
// Every colour is a design-system token (bg-secondary/border-border/
// text-foreground/text-muted-foreground), all already measured in
// index.css; text-accent is deliberately NOT used at this small a size here
// — accent-on-secondary measures 4.09:1 in light mode, which clears the 3:1
// large-text minimum but fails 4.5:1 for body-size text, so accent is
// reserved for the icon marks below (icon/glyph contrast isn't a WCAG text
// criterion) and for the one large headline word, never for small labels.
export function AuthPanel({
    eyebrow,
    headline,
    tagline,
}: {
    eyebrow: string;
    headline: string;
    tagline: string;
}) {
    return (
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-[radial-gradient(120%_90%_at_50%_38%,#1d2f9e_0%,#0b1038_55%,#05071a_100%)] px-10 py-12 text-white lg:order-first lg:flex">
            {/* The lens fills the panel; the copy sits over a gradient that keeps it readable. */}
            <LensScene fallback={<ReticleMark />} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#05071a]/80 via-transparent to-[#05071a]/90" />

            <Link to="/" className="relative flex items-center gap-2.5 text-white">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
                    N
                </span>
                <span className="font-display text-xl font-semibold tracking-tight">nutrilens</span>
            </Link>

            <div className="relative max-w-sm">
                <p className="text-xs font-semibold tracking-wide text-white/80 uppercase">
                    {eyebrow}
                </p>
                <h2 className="mt-3 font-display text-4xl leading-[1.05] font-bold text-white">
                    {headline}
                </h2>
                <p className="mt-4 max-w-xs text-base text-white/80">{tagline}</p>
            </div>
        </aside>
    );
}

// Viewfinder corner brackets, replacing the old pulsing concentric-circle
// "lens" — a still, engineered mark rather than an ambient glow. app-layout.tsx
// now reserves `.lens-glow`/`.lens-glow-strong` for the one camera FAB (see
// its own comment there), so this deliberately does not reach for either
// class; a border-key stroke does the "this is a precise instrument" work
// instead. Purely decorative — the copy beside it already carries the
// meaning — so it is hidden from assistive tech. No animation at all, so
// there is nothing for the reduced-motion guard to need to collapse.
function ReticleMark() {
    return (
        <svg viewBox="0 0 80 80" width={64} height={64} aria-hidden="true" className="relative">
            <path
                d="M4 22V4h18M58 4h18v18M76 58v18H58M22 76H4V58"
                fill="none"
                stroke="var(--border-key)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle cx="40" cy="40" r="3.5" fill="var(--accent)" />
        </svg>
    );
}

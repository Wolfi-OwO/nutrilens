import { Link } from 'react-router';
import { Basket } from '@lucasmarkes/hairline/react';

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
    headline,
    tagline,
}: {
    eyebrow?: string;
    headline: string;
    tagline: string;
}) {
    return (
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-secondary px-10 py-12 text-foreground lg:order-first lg:flex">
            <Link to="/" className="flex items-center gap-2.5 text-foreground">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
                    N
                </span>
                <span className="font-display text-xl font-semibold tracking-tight">nutrilens</span>
            </Link>

            <div className="mx-auto w-full max-w-xs" aria-hidden="true">
                <div className="rounded-lg border border-border bg-background p-4">
                    <Basket />
                </div>
            </div>

            <div className="max-w-sm">
                <h2 className="font-display text-4xl leading-[1.05] font-bold">{headline}</h2>
                <p className="mt-4 max-w-xs text-base text-muted-foreground">{tagline}</p>
            </div>
        </aside>
    );
}

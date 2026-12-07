import { useIntl } from 'react-intl';
import { Link } from 'react-router';
import { LegalPage } from '@/components/layout/legal-page';

// Three macro rings, each stopping short of closing: the same protein, carb and fat colours the dashboard rings use,
// so the page reads as NutriLens even though the address leads nowhere. Lengths are arc fractions of each circle.
const RINGS = [
    { r: 62, colour: 'var(--chart-protein)', fill: 0.72 },
    { r: 46, colour: 'var(--chart-carb)', fill: 0.56 },
    { r: 30, colour: 'var(--chart-fat)', fill: 0.38 },
];

function OpenRings() {
    return (
        <svg
            viewBox="0 0 144 144"
            className="mb-8 h-36 w-36"
            role="presentation"
            aria-hidden="true"
        >
            {RINGS.map(({ r, colour, fill }) => {
                const circumference = 2 * Math.PI * r;
                return (
                    <g key={r} fill="none" strokeWidth="10" transform="rotate(-90 72 72)">
                        <circle cx="72" cy="72" r={r} stroke="var(--muted)" />
                        <circle
                            cx="72"
                            cy="72"
                            r={r}
                            stroke={colour}
                            strokeLinecap="round"
                            strokeDasharray={`${circumference * fill} ${circumference}`}
                        />
                    </g>
                );
            })}
            <text
                x="72"
                y="72"
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-foreground font-display text-2xl font-semibold"
            >
                404
            </text>
        </svg>
    );
}

// The catch-all route. It sits outside ProtectedRoute on purpose: a mistyped address should say "not found" to a
// signed-out visitor too, not bounce them to the login page. RouteSeo already marks every non-public path noindex.
export default function NotFoundPage() {
    const intl = useIntl();
    return (
        <LegalPage
            visual={<OpenRings />}
            title={intl.formatMessage({ id: 'notFound.title' })}
            lede={intl.formatMessage({ id: 'notFound.lede' })}
        >
            <p>
                <Link
                    to="/"
                    className="inline-flex h-10 items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                    {intl.formatMessage({ id: 'notFound.home' })}
                </Link>
            </p>
        </LegalPage>
    );
}

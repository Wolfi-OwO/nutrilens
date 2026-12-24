import { Basket } from '@lucasmarkes/hairline/react';
import { useIntl } from 'react-intl';
import { Link } from 'react-router';
import { LegalPage } from '@/components/layout/legal-page';

// The catch-all route. It sits outside ProtectedRoute on purpose: a mistyped address should say "not found" to a
// signed-out visitor too, not bounce them to the login page. RouteSeo already marks every non-public path noindex.
export default function NotFoundPage() {
    const intl = useIntl();
    return (
        <LegalPage
            visual={
                // A wire basket that tilts to show its bare floor: nothing in here, which is what this address holds.
                <div className="mb-8 w-56">
                    <Basket label="An empty wire basket, tilting toward the pointer" />
                </div>
            }
            title={intl.formatMessage({ id: 'notFound.title' })}
            lede={intl.formatMessage({ id: 'notFound.lede' })}
        >
            <p>
                <Link
                    to="/"
                    className="inline-flex h-10 pointer-coarse:h-[44px] items-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                    {intl.formatMessage({ id: 'notFound.home' })}
                </Link>
            </p>
        </LegalPage>
    );
}

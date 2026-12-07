import { useIntl } from 'react-intl';
import { Link } from 'react-router';
import { LegalPage } from '@/components/layout/legal-page';

// The catch-all route. It sits outside ProtectedRoute on purpose: a mistyped address should say "not found" to a
// signed-out visitor too, not bounce them to the login page. RouteSeo already marks every non-public path noindex.
export default function NotFoundPage() {
    const intl = useIntl();
    return (
        <LegalPage
            title={intl.formatMessage({ id: 'notFound.title' })}
            lede={intl.formatMessage({ id: 'notFound.lede' })}
        >
            <p>
                <Link to="/" className="font-medium text-primary-strong hover:underline">
                    {intl.formatMessage({ id: 'notFound.home' })}
                </Link>
            </p>
        </LegalPage>
    );
}

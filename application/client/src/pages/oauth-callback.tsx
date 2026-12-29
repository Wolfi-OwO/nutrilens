import { useEffect, useState, type FormEvent } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link, useSearchParams } from 'react-router';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api-client';

// oauth.handlers.ts sets the HttpOnly session cookie and redirects here with
// nothing in the URL. This page only confirms the session exists, then does a
// full reload to `/` (not client-side navigation) so AuthProvider re-reads
// /users/me and the whole app starts signed in.
//
// The backend only ever lands a browser here on SUCCESS — a failed exchange
// redirects straight to `/login?error=...` instead (see oauth.handlers.ts),
// which login.tsx already renders as a field-adjacent error. So the one
// failure this page can genuinely reach on its own is a session that did not
// stick (cookies blocked, a stale link opened later) — that case gets an
// explicit, designed failure state instead of a silent redirect home.
// An account with two-factor on gets no session from the provider alone: the code finishes the sign-in.
function TwoFactorStep() {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        api.post('/auth/2fa/oauth', { code: code.trim() })
            .then(() => {
                window.location.replace('/');
            })
            .catch((cause: unknown) => {
                setError(cause instanceof Error ? cause.message : String(cause));
                setBusy(false);
            });
    };

    return (
        <div className="page-enter flex min-h-dvh flex-col items-center justify-center bg-background px-6">
            <form onSubmit={submit} className="flex w-full max-w-xs flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                    <FormattedMessage id="twofactor.loginPrompt" />
                </p>
                <Label htmlFor="oauth-code">
                    <FormattedMessage id="twofactor.loginLabel" />
                </Label>
                <Input
                    id="oauth-code"
                    autoComplete="one-time-code"
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                />
                {error && (
                    <p
                        role="alert"
                        className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive-strong"
                    >
                        {error}
                    </p>
                )}
                <Button type="submit" disabled={busy || code.trim() === ''}>
                    <FormattedMessage id={busy ? 'login.submitting' : 'login.submit'} />
                </Button>
                <Button asChild variant="ghost">
                    <Link to="/login">
                        <FormattedMessage id="oauth.callback.backToLogin" />
                    </Link>
                </Button>
            </form>
        </div>
    );
}

export default function OAuthCallbackPage() {
    const [params] = useSearchParams();
    return params.get('step') === '2fa' ? <TwoFactorStep /> : <SessionCheck />;
}

function SessionCheck() {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        api.get('/users/me')
            .then(() => {
                window.location.replace('/');
            })
            .catch(() => {
                setFailed(true);
            });
    }, []);

    if (failed) {
        return (
            <div className="page-enter flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
                <div className="icon-circle bg-destructive/10">
                    <AlertCircle size={28} strokeWidth={2} className="text-destructive" />
                </div>
                <div className="max-w-xs">
                    <h1 className="font-display text-xl font-semibold text-foreground">
                        <FormattedMessage id="oauth.callback.failedTitle" />
                    </h1>
                    <p className="mt-2 text-sm text-muted-foreground">
                        <FormattedMessage id="oauth.callback.failedBody" />
                    </p>
                </div>
                {/* Routed through Button rather than a hand-rolled link: the
                    hand-rolled version used hover:bg-primary/90, the same
                    alpha-hover pattern button.tsx documents as a measured
                    contrast failure. */}
                <Button asChild className="mt-2">
                    <Link to="/login">
                        <FormattedMessage id="oauth.callback.backToLogin" />
                    </Link>
                </Button>
            </div>
        );
    }

    return (
        // .lens-glow-strong dropped: app-layout.tsx now reserves that halo
        // for the one camera FAB (see its own comment there). A plain
        // border-key ring reads as "this is loading" without competing for
        // the same visual signature.
        <div className="page-enter flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border-key">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-accent" />
            </div>
            <p className="text-sm text-muted-foreground">
                <FormattedMessage id="oauth.callback.signingIn" />
            </p>
        </div>
    );
}

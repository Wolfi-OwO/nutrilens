import type { Request, Response } from 'express';

import {
    clearPendingTwoFactorCookie,
    readPendingTwoFactor,
    setPendingTwoFactorCookie,
} from '../lib/pending-two-factor.ts';
import type { UserRepository } from '../repository/user.repository.ts';
import type { TotpService } from '../services/totp-service.ts';
import { config, isProduction } from '../config/index.ts';
import { signAccessToken } from '../lib/jwt.ts';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../lib/errors.ts';
import { buildAuthorizeUrl, getProvider, isProviderConfigured } from '../lib/oauth-providers.ts';
import {
    newBrowserBinding,
    OAUTH_STATE_COOKIE,
    OAUTH_STATE_COOKIE_MAX_AGE_MS,
    signOAuthState,
    verifyOAuthState,
} from '../lib/oauth-state.ts';
import { readCookie, setSessionCookie } from '../lib/session-cookie.ts';
import type { OAuthProviderName } from '../models/auth-provider.model.ts';
import type { OAuthService } from '../services/oauth-service.ts';

const PROVIDER_NAMES: readonly OAuthProviderName[] = ['github', 'google', 'microsoft'];

function parseProvider(raw: string): OAuthProviderName {
    if (!PROVIDER_NAMES.includes(raw as OAuthProviderName)) {
        throw new NotFoundError(`Unknown provider "${raw}".`);
    }
    const provider = raw as OAuthProviderName;
    if (!isProviderConfigured(provider)) {
        throw new NotFoundError(`"${provider}" login is not configured on this deployment.`);
    }
    return provider;
}

function callbackUrl(req: Request, provider: OAuthProviderName): string {
    // Built from the request itself (not a hardcoded prod URL) so this
    // works unmodified against production, every test revision's own FQDN,
    // and local dev — the provider app registration allow-lists every
    // callback URL it needs to accept, so a redirect_uri built from
    // whatever host actually served the request is safe, not a
    // host-header-injection risk (Express's req.protocol/get('host') for a
    // request that reached this internal-only-network-adjacent app already
    // passed through Azure's own ingress, which sets these from the real
    // edge, not raw client input).
    return `${req.protocol}://${req.get('host')}/auth/${provider}/callback`;
}

/**
 * `GET /auth/:provider` — redirects the browser to the provider's own
 * authorize page. The `state` param (short-lived signed JWT) is this
 * request's CSRF protection; the provider round-trips it back to the
 * callback unchanged.
 */
export function oauthStartHandler() {
    return function oauthStart(req: Request, res: Response): void {
        const provider = parseProvider(req.params.provider ?? '');
        const binding = newBrowserBinding();
        const state = signOAuthState(provider, binding);
        // Lax, not Strict: the provider's redirect back is a cross-site navigation.
        res.cookie(OAUTH_STATE_COOKIE, binding, {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            path: '/auth',
            maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
        });
        const url = buildAuthorizeUrl(provider, callbackUrl(req, provider), state);
        res.redirect(url);
    };
}

/**
 * Where the callback redirects the browser back to after the OAuth
 * exchange. Derived from the request's own origin — same rationale as
 * `callbackUrl` above — so a custom domain in front of the container app
 * (e.g. nutrilens.woofi-developments.at) is preserved instead of bouncing
 * the browser to the deployment's hardcoded default Azure FQDN. The
 * configured base is only a fallback for requests that carry no Host
 * header; trailing slashes are stripped either way so an appended
 * `/oauth/callback` never doubles one up.
 */
export function resolveFrontendBase(req: Request, fallback: string): string {
    const host = req.get('host');
    const origin = host ? `${req.protocol}://${host}` : fallback;
    // Trailing-slash strip without a regex: the Host header is untrusted
    // input, and CodeQL flags `/\/+$/` on it as a possible ReDoS. A linear
    // index scan past trailing slashes, one slice, no backtracking.
    let end = origin.length;
    while (end > 0 && origin.charCodeAt(end - 1) === 47 /* '/' */) {
        end -= 1;
    }
    return end === origin.length ? origin : origin.slice(0, end);
}

/**
 * `GET /auth/:provider/callback` — exchanges the authorization code,
 * resolves the caller to a nutrilens account (via `OAuthService`), and
 * signs the browser in by setting the HttpOnly session cookie before
 * redirecting to the frontend. The token itself never appears in a URL, so it
 * cannot leak through browser history, access logs or a `Referer` header.
 *
 * A failure redirects to `/login?error=...` instead of throwing a raw JSON
 * error — the caller is a browser mid-redirect, not an API client that can
 * do anything useful with a bare 400/500 response.
 */
export function oauthCallbackHandler(oauthService: OAuthService, totpService: TotpService) {
    return async function oauthCallback(req: Request, res: Response): Promise<void> {
        const provider = parseProvider(req.params.provider ?? '');
        const frontendBase = resolveFrontendBase(req, config.oauth.frontendBaseUrl ?? '');
        if (!frontendBase) {
            throw new Error('OAUTH_FRONTEND_BASE_URL is not configured.');
        }

        try {
            verifyOAuthState(
                typeof req.query.state === 'string' ? req.query.state : undefined,
                provider,
                readCookie(req, OAUTH_STATE_COOKIE),
            );
            res.clearCookie(OAUTH_STATE_COOKIE, { path: '/auth' });

            const code = req.query.code;
            if (typeof code !== 'string' || code.length === 0) {
                throw new BadRequestError('Missing authorization code.');
            }

            const adapter = getProvider(provider);
            const tokens = await adapter.exchangeCode(code, callbackUrl(req, provider));
            const profile = await adapter.fetchProfile(tokens);
            const user = await oauthService.resolveAccount(provider, profile, tokens.accessToken);

            // The provider replaces the password, not the second factor: no session until the code is in.
            if (await totpService.isEnabled(user.id)) {
                setPendingTwoFactorCookie(res, user.id);
                res.redirect(`${frontendBase}/oauth/callback?step=2fa`);
                return;
            }

            const token = signAccessToken({ sub: user.id, role: user.role });
            // Not /auth/callback: that path collides with this same router's
            // own `GET /auth/:provider` (Express matches "callback" as
            // :provider before mountFrontend's SPA fallback ever runs), so a
            // real browser redirect here hit this API and 404'd instead of
            // loading the SPA — real Google/Microsoft logins were broken in
            // production. Same bug class as e2e/tests/admin.spec.ts caught
            // for /admin/audit-log; see the comment above mountFrontend(app)
            // in app.ts.
            // The session travels as an HttpOnly cookie, so the token is never in the URL.
            setSessionCookie(res, token);
            res.redirect(`${frontendBase}/oauth/callback`);
        } catch (error) {
            const message =
                error instanceof BadRequestError
                    ? error.message
                    : 'Sign-in failed. Please try again.';
            res.redirect(`${frontendBase}/login?error=${encodeURIComponent(message)}`);
        }
    };
}

/**
 * `POST /auth/2fa/oauth`: finishes a social sign-in that stopped for the two-factor code.
 *
 * @returns A handler that starts the session once the code checks out.
 */
export function oauthTwoFactorHandler(totpService: TotpService, users: UserRepository) {
    return async function oauthTwoFactor(req: Request, res: Response): Promise<void> {
        const userId = readPendingTwoFactor(req);
        const user = userId ? await users.findById(userId) : null;
        if (!user || user.status !== 'active') {
            throw new UnauthorizedError('That sign-in has expired. Start again.');
        }
        await totpService.assertLoginCode(user.id, (req.body as { code: string }).code);
        clearPendingTwoFactorCookie(res);
        setSessionCookie(res, signAccessToken({ sub: user.id, role: user.role }));
        res.status(204).end();
    };
}

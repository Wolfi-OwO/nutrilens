import cors from 'cors';
import type { CorsOptions } from 'cors';
import express from 'express';
import type { Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import { config, isProduction } from './config/index.ts';
import { correlationId, logger } from './lib/logger.ts';
import { httpRequestDuration } from './lib/metrics.ts';
import { errorHandler, notFound } from './middlewares/error-handler.ts';
import { rejectNulBytes } from './middlewares/reject-nul-bytes.ts';
import { apiRateLimiter } from './middlewares/rate-limit.ts';
import { adminRouter } from './routes/admin.routes.ts';
import { apiRootRouter } from './routes/api-root.routes.ts';
import { authRouter } from './routes/auth.routes.ts';
import { dietPlansRouter } from './routes/diet-plan.routes.ts';
import { docsRouter } from './routes/docs.routes.ts';
import { foodCatalogRouter } from './routes/food-catalog.routes.ts';
import { healthRouter } from './routes/health.routes.ts';
import { mealLogsRouter } from './routes/meal-log.routes.ts';
import { metricsRouter } from './routes/metrics.routes.ts';
import { oauthRouter } from './routes/oauth.routes.ts';
import { storeDiscoveryRouter } from './routes/store-discovery.routes.ts';
import { usersRouter } from './routes/users.routes.ts';
import { versionRouter } from './routes/version.routes.ts';
import { drinkLogsRouter } from './routes/drink-log.routes.ts';
import { weightEntriesRouter } from './routes/weight-entry.routes.ts';
import { mountFrontend } from './static-frontend.ts';

/**
 * Answers the `Origin` header against `config.corsAllowedOrigins` instead of
 * echoing `*`. Read per request (not captured once) so a test can point the
 * allow-list somewhere else without rebuilding the app.
 *
 * `credentials` is on so the browser app's HttpOnly session cookie travels on
 * a cross-origin dev setup (frontend and API on different ports). The origin
 * allow-list below is what keeps that safe: a credentialed response is only
 * ever granted to an origin listed in `config.corsAllowedOrigins`, never `*`.
 */
const corsOptions: CorsOptions = {
    origin(origin, callback) {
        // Same-origin browser requests and every non-browser caller (the
        // Prometheus scraper, curl, a health probe) send no Origin at all.
        // Refusing those would break them for no gain — CORS only ever
        // constrains a browser that sent one.
        callback(null, origin === undefined || config.corsAllowedOrigins.includes(origin));
    },
    // Measured before this flag existed: cors() was answering every OPTIONS
    // request with a blanket 204 and no `Allow` header — even for a route
    // that doesn't exist (`OPTIONS /does-not-exist` also came back 204).
    // That's `cors()`'s own default preflight handler intercepting and
    // ending the request before Express's router ever sees it, so a real
    // OPTIONS (an HTTP client asking "what can I do here", not just a
    // browser CORS preflight) never got Express's actual Allow-header
    // answer or a 404 for an unmatched path. `preflightContinue: true`
    // makes cors() only set the CORS headers and pass OPTIONS through to
    // the router, so routes answer it for real (Express auto-generates
    // Allow for a matched path) while a browser's CORS preflight still
    // gets Access-Control-Allow-Origin from this same middleware.
    preflightContinue: true,
    credentials: true,
};

/**
 * Builds the configured Express app — middleware and routes mounted, but
 * not listening. Split from server.ts so tests can exercise real HTTP
 * requests against it without a separate process or a fixed port.
 *
 * @returns The configured, not-yet-listening app.
 */
export function createApp(): Express {
    const app = express();

    // Caddy (docker-compose.prod.yml) terminates TLS in front of this
    // container and forwards plain HTTP, setting X-Forwarded-Proto/-For —
    // without this, req.protocol is always 'http' (breaking the OAuth
    // redirect_uri built in oauth.handlers.ts, which then mismatches the
    // https:// URI registered with every provider) and req.ip is always
    // Caddy's own address (bucketing every real client under one shared
    // rate-limit key). `1` trusts exactly the one hop Caddy represents; a
    // no-op locally, where there's no proxy in front to set these headers
    // at all.
    app.set('trust proxy', 1);

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                ...helmet.contentSecurityPolicy.getDefaultDirectives(),
                // OAuth provider avatars: GitHub and Google return third-party image URLs
                // (github.com avatar_url and google profile.picture) that the browser loads
                // directly from their origins. Microsoft's photo is fetched server-side via
                // Graph and re-served from our own origin, so no third-party CSP needed.
                'img-src': [
                    "'self'",
                    'data:',
                    'avatars.githubusercontent.com',
                    '*.googleusercontent.com',
                ],
                // helmet also allows any https: source for styles and fonts. Everything is self-hosted, so the
                // gateway in front does not have to override this policy to keep it tight.
                'style-src': ["'self'", "'unsafe-inline'"],
                'font-src': ["'self'"],
                'connect-src': ["'self'"],
                // helmet defaults this to 'self', which still lets a page on
                // this origin frame another page on it. Nothing here is ever
                // legitimately framed, by anyone.
                'frame-ancestors': ["'none'"],
            },
        },
        // Spelled out rather than left to helmet's default (1 year, no
        // preload) so the value is auditable here. TLS terminates at Caddy
        // and the container speaks plain HTTP, but the header still reaches
        // the browser over Caddy's own HTTPS connection, which is the only
        // place HSTS is honoured — a browser ignores it on a plain-HTTP
        // response, so this is a no-op locally rather than a lockout risk.
        strictTransportSecurity: {
            maxAge: 63_072_000,
            includeSubDomains: true,
        },
    }));
    app.use(cors(corsOptions));
    // issue #63: reuses an incoming X-Correlation-Id (set by a caller, or by
    // this same header on the way back to a client) rather than always
    // minting a fresh id, so a request that already carries one traces
    // end-to-end instead of getting a new id at every hop.
    app.use(pinoHttp({ logger, genReqId: (req) => correlationId(req.headers) }));
    app.use(express.json());
    app.use(rejectNulBytes);

    // issue #64: observes every request's latency, labeled once the router
    // has matched it to a route pattern (req.route), not the raw path — so
    // /users/<uuid> and /users/<other-uuid> are one time series, not one
    // per user. Mounted before the rate limiter for the same reason
    // healthRouter is: a Prometheus scraper polling every few seconds is
    // not the traffic that limiter exists to catch.
    app.use((req, res, next) => {
        const stop = httpRequestDuration.startTimer();
        res.on('finish', () => {
            // req.route is typed `any` by @types/express — narrowed here
            // rather than trusted, since an unmatched request (a 404) never
            // gets one and req.path is the honest fallback for it.
            const route = req.route as { path?: string } | undefined;
            stop({
                method: req.method,
                // A request no route matched must not put its own path into a label: every distinct
                // path would become a new time series, so anyone could grow the process's memory.
                route: route?.path ?? 'unmatched',
                status_code: res.statusCode,
            });
        });
        next();
    });
    app.use(metricsRouter);

    // Mounted before every other route, so an orchestrator's liveness probe
    // (healthRouter, below) is the only endpoint exempt from the app-wide cap.
    app.use(healthRouter);
    app.use(apiRateLimiter);

    // Interactive API docs (issue #26): dev/staging convenience only, never
    // reachable when NODE_ENV=production.
    if (!isProduction) {
        app.use(docsRouter);
    }

    app.use(apiRootRouter);
    app.use(versionRouter);
    app.use(authRouter);
    app.use(oauthRouter);
    app.use(usersRouter);
    app.use(adminRouter);
    app.use(dietPlansRouter);
    app.use(mealLogsRouter);
    app.use(weightEntriesRouter);
    app.use(drinkLogsRouter);
    app.use(foodCatalogRouter);
    app.use(storeDiscoveryRouter);

    // application/client's built assets (a no-op if they're not present — see
    // static-frontend.ts). Must come after every API router: it falls back
    // to index.html for anything not already matched above — which also
    // means a frontend client-side route sharing a literal path with a
    // route above (not just a common prefix) is permanently unreachable by
    // a real navigation: the API handler above answers first, every time,
    // with raw JSON instead of the SPA. A client-side <Link>/useNavigate
    // never notices (it never leaves the SPA to ask the server), so this
    // only surfaces on a hard reload, an external redirect (e.g. the OAuth
    // callback), or a test using page.goto()/curl. Caught for real once,
    // the hard way, in e2e/tests/admin.spec.ts — check new frontend routes
    // against the API paths above before adding either one.
    mountFrontend(app);

    // Must be mounted last: 404s for unmatched routes, then the centralized
    // error handler for anything thrown or rejected upstream.
    app.use(notFound);
    app.use(errorHandler);

    return app;
}

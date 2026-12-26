// Centralised application configuration (12-factor: read from the environment).
// Every tunable value lives here so the rest of the code never touches process.env.

import { pinVerifyFullSsl } from '../lib/database-url.ts';

export const config = {
    /** HTTP port the API listens on. */
    port: Number(process.env.PORT) || 8080,
    /** Runtime environment. */
    nodeEnv: process.env.NODE_ENV ?? 'development',
    /**
     * Test mode: nobody signs in, every request is the one fixed test user. For trying the app on a laptop or in a
     * preview without accounts; validateConfig refuses it in production, so it can never open a real deployment.
     */
    testMode: process.env.TEST_MODE === 'true',
    /** pino's level names: trace/debug/info/warn/error/fatal/silent. Issue #61. */
    logLevel: process.env.LOG_LEVEL ?? 'info',
    /** Issue #64: gates GET /metrics. Optional, mirroring internalServiceToken below. */
    metricsToken: process.env.METRICS_TOKEN,
    /** PostgreSQL connection string. No default — there's no safe one.
     * Remote targets get sslmode=verify-full pinned onto them; see
     * lib/database-url.ts for why that can't be left to the environment. */
    databaseUrl: process.env.DATABASE_URL ? pinVerifyFullSsl(process.env.DATABASE_URL) : undefined,
    /**
     * Connections per API process. The database allows max_connections=40, 3 of them reserved for superusers, so 37
     * are ours. A deploy runs up to 5 processes at once (4 autoscaled replicas of the old slot plus the new one):
     * 5 x 6 = 30, leaving 7 for migrations, backups and psql. The old default of 20 answered 500 (error 53300) as
     * soon as a second replica got busy. Requests beyond the pool wait in line. E2e tests override to 30.
     */
    databasePoolMax: Number(process.env.DATABASE_POOL_MAX) || 6,
    /** How long a request waits for a pool connection (queue and connect) before it is answered 503. */
    databaseConnectTimeoutMs: Number(process.env.DATABASE_CONNECT_TIMEOUT_MS) || 5000,
    /** Secret used to sign session JWTs. No default — there's no safe one. */
    jwtSecret: process.env.JWT_SECRET,
    /** `jsonwebtoken`'s `expiresIn` — a number of seconds, or a vercel/ms string like `1h`. */
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
    /**
     * Browser origins allowed to call this API cross-origin, comma-separated.
     * No default — `cors()` with no options answers every origin with
     * `Access-Control-Allow-Origin: *`, which is what this replaced.
     * Production serves the frontend same-origin (static-frontend.ts), where
     * CORS never applies at all; this exists for the split-origin setups
     * (local `npm run dev` on :5173, a preview deployment) that do need it.
     */
    corsAllowedOrigins: (process.env.CORS_ALLOWED_ORIGINS ?? '')
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),

    // Optional — manual meal logging works with none of this set; only the
    // photo-prediction path needs it. See
    // organizational/adr/0003-ai-server-client-contract.md.
    /** Base URL of the internal-only AI-detection service. No default. */
    aiServerUrl: process.env.AI_SERVER_URL,
    /** NFR-SEC-01: shared secret sent as X-Internal-Service-Token on every
     * ai-server request — defense in depth on top of network isolation.
     * Optional, mirroring ai-server's own config.py: unset in local dev. */
    internalServiceToken: process.env.INTERNAL_SERVICE_TOKEN,
    /** Per-attempt request timeout to the AI server. Measured on dev machine:
     * - Cold start (container restart, model load + inference): ~1241ms
     * - Warm inference (model cached in RAM): ~120ms
     * Timeout must cover cold starts since production uses minReplicas=0 (scales to
     * zero after 5min idle). With maxRetries=1, worst case is 2*timeout total.
     * 3000ms per attempt: covers cold starts + variance, gives 6s total budget
     * (well under NFR-PERF-01's 3s p95 IF the service is warm, but 6s acknowledges
     * the reality of cold starts in production). On Azure Burstable vCPU, expect
     * similar or slightly slower. */
    aiServerTimeoutMs: Number(process.env.AI_SERVER_TIMEOUT_MS) || 3000,
    /** Retries on a transient failure (timeout, connection error, 5xx) — not retried on a 4xx (e.g. a malformed image). */
    aiServerMaxRetries: Number(process.env.AI_SERVER_MAX_RETRIES) || 1,
    /** Consecutive failures before the circuit breaker opens and skips the AI path entirely. */
    aiServerCircuitBreakerThreshold: Number(process.env.AI_SERVER_CIRCUIT_BREAKER_THRESHOLD) || 5,
    /** How long the circuit stays open before allowing another attempt. */
    aiServerCircuitBreakerCooldownMs: Number(process.env.AI_SERVER_CIRCUIT_BREAKER_COOLDOWN_MS) || 30_000,

    /** App-wide per-IP request cap (middlewares/rate-limit.ts). 300/15min fits
     * one real browsing session comfortably; an e2e suite creating dozens of
     * accounts from one source IP does not, so this is configurable rather
     * than a magic number the e2e workflow would otherwise need to work around. */
    apiRateLimitMax: Number(process.env.API_RATE_LIMIT_MAX) || 300,
    /** POST /auth/login cap per IP (middlewares/rate-limit.ts) — tight on
     * purpose (anti-brute-force), which is exactly why an e2e suite hits it:
     * register() logs in right after creating the account, so N test
     * registrations is N logins against a 10/15min budget meant for one
     * human, not a same-IP test run. Configurable for the same reason as
     * apiRateLimitMax above. */
    loginRateLimitMax: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,

    // OAuth login (issue #153) — each provider is fully optional. A provider
    // with no client id/secret set simply doesn't appear as a login option
    // (see oauth-providers.ts's isProviderConfigured), rather than the
    // server refusing to start — local dev and CI never need real OAuth apps.
    oauth: {
        github: {
            clientId: process.env.GITHUB_CLIENT_ID,
            clientSecret: process.env.GITHUB_CLIENT_SECRET,
        },
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
        microsoft: {
            clientId: process.env.MICROSOFT_CLIENT_ID,
            clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
        },
        /** Where the OAuth callback redirects the browser back to after a
         * login — fallback only: the handler derives the origin from the
         * request's own Host header (see oauth.handlers.ts), so custom
         * domains layered over the container app keep working. Needed only
         * when a request can reach this app without a Host header. */
        frontendBaseUrl: process.env.OAUTH_FRONTEND_BASE_URL,
    },

    // Stamped into the image by the Dockerfile's OCI labels/build-args (see
    // GET /version and application/client's footer) — 'dev' outside a real build.
    buildInfo: {
        name: 'nutrilens',
        version: process.env.APP_VERSION ?? 'dev',
        revision: process.env.APP_REVISION ?? '',
        buildDate: process.env.APP_BUILD_DATE ?? '',
        repositoryUrl: process.env.APP_REPOSITORY_URL ?? 'https://github.com/Wolfi-OwO/nutrilens',
    },
};

export const isProduction = config.nodeEnv === 'production';

/**
 * A 256-bit secret, expressed as characters. `openssl rand -base64 48` (what
 * .env.example tells you to run) produces 64, so this rejects only
 * hand-typed secrets — the ones an HS256 signature can actually be
 * brute-forced back out of offline, since every token this API issues is a
 * free plaintext/signature pair to attack.
 */
const MIN_JWT_SECRET_LENGTH = 32;

/** Fail fast on missing required configuration, before server.ts does anything else. */
export function validateConfig(): void {
    if (config.testMode && config.nodeEnv === 'production') {
        throw new Error('TEST_MODE=true is not allowed in production: it switches sign-in off.');
    }
    if (!config.databaseUrl) {
        throw new Error('DATABASE_URL is not set.');
    }
    if (!config.jwtSecret) {
        throw new Error('JWT_SECRET is not set.');
    }
    if (config.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
        throw new Error(
            `JWT_SECRET must be at least ${String(MIN_JWT_SECRET_LENGTH)} characters — generate one with \`openssl rand -base64 48\`.`,
        );
    }
    if (config.corsAllowedOrigins.length === 0) {
        throw new Error(
            'CORS_ALLOWED_ORIGINS is not set. Set it to this deployment\'s own frontend origin (comma-separated for more than one); "*" is not accepted.',
        );
    }
    if (config.corsAllowedOrigins.includes('*')) {
        throw new Error('CORS_ALLOWED_ORIGINS must list real origins — "*" would restore the wildcard this replaced.');
    }
    // metricsToken is optional everywhere else (local dev, CI have no scraper
    // to authenticate) but not here: unset in production means GET /metrics
    // is fully public, handing out request-rate/latency data to anyone who
    // finds the path. Fail loudly at boot rather than run that silently.
    // Reads config.nodeEnv directly (not the `isProduction` constant below,
    // computed once at import time) so this reacts to a value set/changed
    // after the module loaded, same as every other check in this function.
    if (config.nodeEnv === 'production' && !config.metricsToken) {
        throw new Error('METRICS_TOKEN is not set. GET /metrics would be fully public in production.');
    }
}

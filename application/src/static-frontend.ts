import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Express } from 'express';
import { isApiPath } from './lib/api-path-segments.ts';
import { PAGES } from './seo/pages.ts';
import { renderIndex } from './seo/render.ts';

// The Dockerfile copies application/client's built dist/ here (see application/Dockerfile) —
// a sibling of dist/ (compiled) or src/ (typecheck-only), one level up from either.
const FRONTEND_DIST = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

// Vite puts a content hash in every file name under assets/, so a changed file is always a new URL and may be kept for
// a year. Everything else (index.html, the icon) keeps its name across releases, so it is revalidated with its ETag:
// "no-cache" still stores the file, and an unchanged one costs a 304 with no body, while a deploy shows at once.
const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE = 'no-cache';
const ASSETS_DIR = join(FRONTEND_DIST, 'assets') + sep;

/**
 * Every path application/client/src/App.tsx answers. index.html is the reply for any URL, but only these are a 200: a
 * made-up address gets the same shell with a 404 status, so crawlers drop it and the client renders its not-found
 * page. A route added to App.tsx has to be added here too (tests/lib/known-routes.test.ts checks the two agree).
 */
export const KNOWN_ROUTES: ReadonlySet<string> = new Set([
    '/',
    '/login',
    '/register',
    '/oauth/callback',
    '/about',
    '/impressum',
    '/datenschutz',
    '/agb',
    '/datenquellen',
    '/log-meal',
    '/plan',
    '/progress',
    '/profile',
    '/admin',
    '/admin/users',
    '/admin/audit',
]);

export function isKnownRoute(pathname: string): boolean {
    return KNOWN_ROUTES.has(pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname);
}

/**
 * Serves application/client's built assets and falls back to index.html for
 * client-side routes, mirroring portfolio-webpage's Express + client/dist
 * pattern. A no-op if the built assets aren't present (local `npm run dev`
 * runs the frontend from its own Vite server instead — see
 * application/client/.env.example's VITE_API_BASE_URL).
 *
 * Must be mounted after every API router and before `notFound`.
 */
export function mountFrontend(app: Express): void {
    if (!existsSync(FRONTEND_DIST)) {
        return;
    }

    app.use(
        express.static(FRONTEND_DIST, {
            index: false,
            setHeaders: (res, filePath) => {
                res.setHeader(
                    'Cache-Control',
                    filePath.startsWith(ASSETS_DIR) ? IMMUTABLE : REVALIDATE,
                );
            },
        }),
    );

    // RFC 9116. express.static skips dot-directories, so this one file is served by hand.
    app.get('/.well-known/security.txt', (_req, res, next) => {
        res.type('text/plain').sendFile(
            join(FRONTEND_DIST, '.well-known', 'security.txt'),
            { dotfiles: 'allow' },
            (error) => {
                if (error) next();
            },
        );
    });

    // Read once: index.html only changes with a deploy, and a failed read falls back to sending the file untouched.
    let template: string | undefined;
    try {
        template = readFileSync(join(FRONTEND_DIST, 'index.html'), 'utf8');
    } catch {
        template = undefined;
    }

    app.get(/.*/, (req, res, next) => {
        if (isApiPath(req.path)) {
            next();
            return;
        }
        const known = isKnownRoute(req.path);
        res.status(known ? 200 : 404).set('Cache-Control', REVALIDATE);
        // The app itself (dashboard, plan, admin, sign-in) is not content. The client adds the same noindex, but a
        // header is read on the first fetch, before any script runs.
        const normalised = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
        if (known && PAGES[normalised] === undefined) res.set('X-Robots-Tag', 'noindex, nofollow');
        if (template === undefined) {
            res.sendFile(join(FRONTEND_DIST, 'index.html'));
            return;
        }
        res.type('html').send(renderIndex(template, req.path));
    });
}

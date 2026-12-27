import type { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';

import { isProduction } from '../config/index.ts';
import { AppError, LoginRejectedError, NotFoundError, ValidationError } from '../lib/errors.ts';
import { logger } from '../lib/logger.ts';

/**
 * Catch-all for unmatched routes -> forwards a 404 to the error handler.
 *
 * @param req - The incoming request.
 * @param _res - Unused; the error handler owns the response.
 * @param next - Forwards the generated {@link NotFoundError}.
 */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
    next(new NotFoundError(`Cannot ${req.method} ${req.originalUrl}`));
}

/**
 * Centralised error handler — maps AppError instances to their status code
 * and keeps internal (5xx) details out of client responses in production.
 *
 * @param err - The thrown or rejected value, from any upstream handler.
 * @param _req - Unused.
 * @param res - Used to send the mapped status code and JSON error body.
 * @param _next - Unused; this is the terminal handler in the chain.
 */
export function errorHandler(
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
): void {
    if (err instanceof AppError) {
        if (err.statusCode === 503) {
            res.set('Retry-After', '1');
        }
        res.status(err.statusCode).json({
            error: err.name,
            message: err.expose || !isProduction ? err.message : 'Internal Server Error',
            statusCode: err.statusCode,
            ...(err instanceof ValidationError ? { issues: err.issues } : {}),
            ...(err instanceof LoginRejectedError ? { legacyLogin: err.legacyLogin } : {}),
        });
        return;
    }

    // multer aborts an over-sized upload mid-stream and rejects here — the
    // byte cap that keeps a buffer away from sharp in the first place (see
    // routes/users.routes.ts and routes/meal-log.routes.ts). Without this
    // branch it fell through to the 500 below, telling a user who picked a
    // 5MB photo that the server was broken. Its messages are multer's own
    // fixed strings ("File too large"), never anything the client supplied.
    if (err instanceof MulterError) {
        res.status(400).json({
            error: 'BadRequestError',
            message: err.message,
            statusCode: 400,
        });
        return;
    }

    // body-parser (express.json) rejects an oversized or malformed body with an http-errors object. Pen test 2026-12-23:
    // a 200 KB login body and a broken JSON string both answered 500 instead of 413 and 400.
    const parserStatus = (err as { status?: unknown } | null)?.status;
    if (typeof parserStatus === 'number' && parserStatus >= 400 && parserStatus < 500) {
        const tooLarge = parserStatus === 413;
        res.status(tooLarge ? 413 : 400).json({
            error: tooLarge ? 'PayloadTooLargeError' : 'BadRequestError',
            message: tooLarge
                ? 'The request body is too large.'
                : 'The request body could not be read.',
            statusCode: tooLarge ? 413 : 400,
        });
        return;
    }

    const message = err instanceof Error ? err.message : 'Internal server error';
    // The client is told nothing in production (below) — so this is the only
    // record that the failure happened at all. pino-http logs the 500 status
    // but not what threw.
    logger.error({ err }, 'unhandled error');
    res.status(500).json({
        error: 'InternalServerError',
        message: isProduction ? 'Internal Server Error' : message,
        statusCode: 500,
    });
}

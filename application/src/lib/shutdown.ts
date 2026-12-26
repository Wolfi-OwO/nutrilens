import type { Server, ServerResponse } from 'node:http';

import { logger } from './logger.ts';

/** `docker stop` kills the container 10 s after SIGTERM; everything has to be over well before that. */
const DRAIN_DEADLINE_MS = 7000;

/**
 * Drains the server on SIGTERM (autoscaler scale-down, deploy) and SIGINT: no new connections, requests in flight
 * are answered, then the database pool is closed and the process exits. Without this the gateway saw its requests
 * cut off and answered 502.
 *
 * @param server - The listening HTTP server.
 * @param closeDatabase - Ends the connection pool.
 */
export function drainOnSignal(server: Server, closeDatabase: () => Promise<void>): void {
    const inFlight = new Set<ServerResponse>();
    let draining = false;

    // A keep-alive connection would otherwise stay open after its answer and take one more request.
    const closeAfterAnswer = (res: ServerResponse): void => {
        if (!res.headersSent) res.setHeader('Connection', 'close');
    };
    server.prependListener('request', (_req, res: ServerResponse) => {
        inFlight.add(res);
        res.once('close', () => inFlight.delete(res));
        if (draining) closeAfterAnswer(res);
    });

    const drain = (signal: string): void => {
        if (draining) return;
        draining = true;
        logger.info({ signal, inFlight: inFlight.size }, 'draining before exit');
        inFlight.forEach(closeAfterAnswer);

        setTimeout(() => {
            logger.error({ inFlight: inFlight.size }, 'drain deadline passed, exiting');
            process.exit(1);
        }, DRAIN_DEADLINE_MS).unref();

        // Stops accepting at once and drops idle connections; calls back when the last request has been answered.
        server.close(() => {
            closeDatabase()
                .catch((error: unknown) => logger.error({ err: error }, 'closing the database pool failed'))
                .finally(() => process.exit(0));
        });
    };

    process.on('SIGTERM', drain);
    process.on('SIGINT', drain);
}

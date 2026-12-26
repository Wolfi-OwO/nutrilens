import { createApp } from './app.ts';
import { config, validateConfig } from './config/index.ts';
import { getPool } from './database/connection.ts';
import { logger } from './lib/logger.ts';
import { drainOnSignal } from './lib/shutdown.ts';

// Refuse to start with missing required config (DATABASE_URL).
validateConfig();

const app = createApp();

const server = app.listen(config.port, () => {
    logger.info({ port: config.port }, 'application listening');
});

drainOnSignal(server, () => getPool().shutdown());

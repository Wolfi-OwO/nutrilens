/**
 * Local load check: `npm run load-check` (needs Docker; touches nothing outside this machine).
 *
 * Builds the real API image, runs it with production's limits (1 CPU, 256 MB) against a database with
 * max_connections=40 and a non-superuser role, and drives 50 to 1000 signed-in users without think time over the
 * four endpoints that failed on 2026-12-25. Fails on any 500 or network error, on any 503 with 4 or 5 replicas,
 * or when the API holds more than 30 connections. One replica is measured too: it may shed load with 503.
 *
 * SECONDS_PER_STEP (default 15) sets the length of a step; DB_DELAY_MS adds network delay in front of the
 * database, which in production sits on a second server.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import jwt from 'jsonwebtoken';
import pg from 'pg';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const seconds = Number(process.env.SECONDS_PER_STEP || 15);
const delayMs = Number(process.env.DB_DELAY_MS || 0);
const secret = 'local-load-check-secret-not-used-anywhere';
const database = 'nutrilens-load-db';
const ports = [8191, 8192, 8193, 8194, 8195];
const replicas = ports.map((port) => `nutrilens-load-api-${port}`);
const paths = ['/users/me', '/meal-logs', '/diet-plans', '/weight-entries'];
const appUrl = 'postgresql://app:app@127.0.0.1:55441/nl';

const docker = (...args) => execFileSync('docker', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanUp = () => {
    for (const name of [database, ...replicas]) {
        try {
            docker('rm', '-f', name);
        } catch {
            // Not there: nothing to remove.
        }
    }
};

async function connect(url) {
    for (let attempt = 0; ; attempt++) {
        const client = new pg.Client({ connectionString: url });
        try {
            await client.connect();
            return client;
        } catch (error) {
            if (attempt > 60) throw error;
            await sleep(1000);
        }
    }
}

async function step(users, processes) {
    const counts = {};
    const times = [];
    const end = Date.now() + seconds * 1000;
    let sent = 0;
    let peak = 0;
    let sampling = true;
    const sampler = (async () => {
        while (sampling) {
            const { rows } = await admin.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE usename = 'app'");
            peak = Math.max(peak, rows[0].n);
            await sleep(100);
        }
    })();
    await Promise.all(
        tokens.slice(0, users).map(async (token) => {
            while (Date.now() < end) {
                const i = sent++;
                const url = `http://127.0.0.1:${ports[i % processes]}${paths[Math.floor(i / processes) % paths.length]}`;
                const started = Date.now();
                try {
                    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
                    await response.arrayBuffer();
                    counts[response.status] = (counts[response.status] ?? 0) + 1;
                } catch {
                    counts.network = (counts.network ?? 0) + 1;
                }
                times.push(Date.now() - started);
            }
        }),
    );
    sampling = false;
    await sampler;
    times.sort((a, b) => a - b);
    const at = (share) => times[Math.floor((times.length - 1) * share)];
    const bad = Object.keys(counts).filter((key) => key !== '200' && !(processes === 1 && key === '503'));
    const passed = bad.length === 0 && peak <= 30;
    console.log(
        `${passed ? 'ok  ' : 'FAIL'} ${processes} replica(s), ${users} users: ${Math.round(times.length / seconds)} req/s, ` +
            `p50 ${at(0.5)} ms, p99 ${at(0.99)} ms, max ${at(1)} ms, connections ${peak}, ${JSON.stringify(counts)}`,
    );
    return passed;
}

let admin;
let tokens;
let passed = true;
cleanUp();
try {
    console.log('building the API image ...');
    docker('build', '-q', '-f', 'apps/api/Dockerfile', '-t', 'nutrilens-load-check', '.');
    docker('run', '-d', '--name', database, '--cap-add', 'NET_ADMIN', '-e', 'POSTGRES_PASSWORD=su',
        '-p', '127.0.0.1:55441:5432', 'postgis/postgis:16-3.4-alpine', '-c', 'max_connections=40');
    await sleep(8000); // the image restarts Postgres once while initialising
    const setup = await connect('postgresql://postgres:su@127.0.0.1:55441/postgres');
    await setup.query("CREATE ROLE app LOGIN PASSWORD 'app'");
    await setup.query('CREATE DATABASE nl OWNER app');
    await setup.end();
    admin = await connect('postgresql://postgres:su@127.0.0.1:55441/nl');
    await admin.query('CREATE EXTENSION postgis');
    execFileSync('node', ['apps/api/scripts/run-migrations.mjs'], { cwd: root, env: { ...process.env, DATABASE_URL: appUrl }, stdio: 'ignore' });
    const { rows } = await admin.query(
        "INSERT INTO users (email, display_name) SELECT 'load' || g || '@example.invalid', 'load' FROM generate_series(1, 1000) g RETURNING id",
    );
    tokens = rows.map(({ id }) => jwt.sign({ sub: id, role: 'user' }, secret, { expiresIn: '1h' }));
    if (delayMs) {
        docker('exec', database, 'sh', '-c', `apk add -q iproute2-tc && tc qdisc add dev eth0 root netem delay ${delayMs}ms limit 100000`);
    }

    for (const [index, name] of replicas.entries()) {
        docker('run', '-d', '--name', name, '--network', 'host', '--cpus', '1', '--memory', '256m',
            '-e', `PORT=${ports[index]}`, '-e', `DATABASE_URL=${appUrl}`, '-e', `JWT_SECRET=${secret}`,
            '-e', 'NODE_ENV=development', '-e', 'CORS_ALLOWED_ORIGINS=http://localhost', '-e', 'LOG_LEVEL=error',
            '-e', 'API_RATE_LIMIT_MAX=100000000', 'nutrilens-load-check');
    }
    for (const port of ports) {
        for (let attempt = 0; ; attempt++) {
            if (await fetch(`http://127.0.0.1:${port}/readyz`).then((r) => r.ok, () => false)) break;
            if (attempt > 60) throw new Error(`replica on port ${port} never became ready`);
            await sleep(500);
        }
    }

    for (const processes of [1, 4, 5]) {
        for (const users of [50, 200, 500, 1000]) {
            passed = (await step(users, processes)) && passed;
        }
    }
    for (const name of replicas) {
        const [running, oom] = docker('inspect', '-f', '{{.State.Running}} {{.State.OOMKilled}}', name).trim().split(' ');
        if (running !== 'true' || oom === 'true') {
            console.log(`FAIL ${name} died (out of memory: ${oom})`);
            passed = false;
        }
    }
} finally {
    await admin?.end();
    cleanUp();
}
process.exit(passed ? 0 : 1);

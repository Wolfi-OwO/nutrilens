/**
 * Local load check: `npm run load-check` (needs Docker; touches nothing outside this machine).
 *
 * Builds the real API image and runs API and database with production's limits (docker-compose.prod.yml: API 1 CPU and
 * 256 MB, database 0.5 CPU, 512 MB, max_connections=40) behind a Caddy gateway balancing like the live one. 1000
 * users with their own rows are seeded, and 50 to 1000 of them at a time, without think time, call the
 * four endpoints that failed on 2026-12-25. Fails on any 500 or network error, on any 503 with 4 or 5 replicas,
 * or when the API holds more than 30 connections. One replica is measured too: it may shed load with 503.
 *
 * A last step removes one of 4 replicas with `docker stop` under 500 users, as the autoscaler does: no request may fail.
 *
 * The gateway needs `fail_duration` for that (see below). ONLY_SCALE_DOWN=1 runs just that step. SECONDS_PER_STEP (default 15) sets the length of a step; DB_DELAY_MS adds network delay in front of the
 * database, which in production sits on a second server.
 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import jwt from 'jsonwebtoken';
import pg from 'pg';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const seconds = Number(process.env.SECONDS_PER_STEP || 15);
const delayMs = Number(process.env.DB_DELAY_MS || 0);
const secret = 'local-load-check-secret-not-used-anywhere';
const database = 'nutrilens-load-db';
const ports = [8191, 8192, 8193, 8194, 8195];
const replicas = ports.map((port) => `nutrilens-load-api-${port}`);
const gateway = 'nutrilens-load-gateway';
// One gateway listener per replica count, so each step can choose how many replicas are behind it.
const gatewayPorts = { 1: 8201, 4: 8204, 5: 8205 };
const network = 'nutrilens-load-net';
const paths = ['/users/me', '/meal-logs', '/diet-plans', '/weight-entries'];
// The replicas reach the database by name; this script reaches it through the published port.
const appUrl = `postgresql://app:app@${database}:5432/nl`;
const hostUrl = 'postgresql://app:app@127.0.0.1:55441/nl';

const docker = (...args) =>
    execFileSync('docker', args, {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanUp = () => {
    for (const args of [
        ...[database, gateway, ...replicas].map((name) => ['rm', '-f', name]),
        ['network', 'rm', network],
    ]) {
        try {
            docker(...args);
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
            const { rows } = await admin.query(
                "SELECT count(*)::int AS n FROM pg_stat_activity WHERE usename = 'app'",
            );
            peak = Math.max(peak, rows[0].n);
            await sleep(100);
        }
    })();
    await Promise.all(
        tokens.slice(0, users).map(async (token) => {
            while (Date.now() < end) {
                const i = sent++;
                const url = `http://127.0.0.1:${gatewayPorts[processes]}${paths[i % paths.length]}`;
                const started = Date.now();
                try {
                    const response = await fetch(url, {
                        headers: { authorization: `Bearer ${token}` },
                    });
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
    const bad = Object.keys(counts).filter(
        (key) => key !== '200' && !(processes === 1 && key === '503'),
    );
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
    docker('build', '-q', '-f', 'infrastructure/Dockerfile', '-t', 'nutrilens-load-check', '.');
    docker('network', 'create', network);
    docker(
        'run',
        '-d',
        '--name',
        database,
        '--network',
        network,
        '--cap-add',
        'NET_ADMIN',
        '-e',
        'POSTGRES_PASSWORD=su',
        '--cpus',
        '0.5',
        '--memory',
        '512m',
        '-p',
        '127.0.0.1:55441:5432',
        'postgis/postgis:16-3.4-alpine',
        ...[
            'max_connections=40',
            'shared_buffers=128MB',
            'effective_cache_size=384MB',
            'work_mem=4MB',
            'maintenance_work_mem=64MB',
        ].flatMap((setting) => ['-c', setting]),
    );
    await sleep(8000); // the image restarts Postgres once while initialising
    const setup = await connect('postgresql://postgres:su@127.0.0.1:55441/postgres');
    await setup.query("CREATE ROLE app LOGIN PASSWORD 'app'");
    await setup.query('CREATE DATABASE nl OWNER app');
    await setup.end();
    admin = await connect('postgresql://postgres:su@127.0.0.1:55441/nl');
    await admin.query('CREATE EXTENSION postgis');
    execFileSync('node', ['application/scripts/run-migrations.mjs'], {
        cwd: root,
        env: { ...process.env, DATABASE_URL: hostUrl },
        stdio: 'ignore',
    });
    const { rows } = await admin.query(
        "INSERT INTO users (email, display_name) SELECT 'load' || g || '@example.invalid', 'load' FROM generate_series(1, 1000) g RETURNING id",
    );
    // About a month of use per user, so the lists the endpoints answer are not empty.
    await admin.query(`
        INSERT INTO diet_plans (user_id, daily_calorie_target, protein_target_grams, carb_target_grams, fat_target_grams, goal, starts_at)
            SELECT id, 2200, 150, 220, 70, 'maintain', now() - interval '60 days' FROM users;
        INSERT INTO meal_logs (user_id, diet_plan_id, source, logged_at)
            SELECT user_id, id, 'manual_search', now() - d * interval '12 hours' FROM diet_plans, generate_series(1, 40) d;
        INSERT INTO meal_log_items (meal_log_id, food_name, portion_grams, confidence, calories)
            SELECT id, 'food ' || n, 100, 1, 250 FROM meal_logs, generate_series(1, 3) n;
        INSERT INTO weight_entries (user_id, weight_kg, recorded_at)
            SELECT id, 75, now() - d * interval '1 day' FROM users, generate_series(1, 30) d;
        ANALYZE;
    `);
    tokens = rows.map(({ id }) => jwt.sign({ sub: id, role: 'user' }, secret, { expiresIn: '1h' }));
    if (delayMs) {
        docker(
            'exec',
            database,
            'sh',
            '-c',
            `apk add -q iproute2-tc && tc qdisc add dev eth0 root netem delay ${delayMs}ms limit 100000`,
        );
    }

    for (const [index, name] of replicas.entries()) {
        docker(
            'run',
            '-d',
            '--name',
            name,
            '--network',
            network,
            // One DNS name per replica count, so each step can choose how many replicas are behind the gateway.
            ...Object.keys(gatewayPorts).flatMap((count) =>
                index < Number(count) ? ['--network-alias', `app${count}`] : [],
            ),
            '-p',
            `127.0.0.1:${ports[index]}:8080`,
            '--cpus',
            '1',
            '--memory',
            '256m',
            '-e',
            'PORT=8080',
            '-e',
            `DATABASE_URL=${appUrl}`,
            '-e',
            `JWT_SECRET=${secret}`,
            '-e',
            'NODE_ENV=development',
            '-e',
            'CORS_ALLOWED_ORIGINS=http://localhost',
            '-e',
            'LOG_LEVEL=error',
            '-e',
            'API_RATE_LIMIT_MAX=100000000',
            'nutrilens-load-check',
        );
    }
    // The live site block (replicas found by DNS, refreshed every 5 s, least_conn, lb_try_duration 3s) plus
    // fail_duration, without which a removed replica keeps being picked until the refresh and answers 502.
    // GATEWAY_FAIL_DURATION= (empty) runs it without, to reproduce that.
    const caddyfile = join(mkdtempSync(join(tmpdir(), 'nutrilens-load-')), 'Caddyfile');
    const site = ([count, port]) => `:${port} {
    reverse_proxy {
        dynamic a {
            name app${count}
            port 8080
            refresh 5s
        }
        lb_policy least_conn
        lb_try_duration 3s
        lb_try_interval 250ms
        ${process.env.GATEWAY_FAIL_DURATION ?? 'fail_duration 5s'}
    }
}
`;
    writeFileSync(
        caddyfile,
        `{\n    admin off\n    auto_https off\n}\n${Object.entries(gatewayPorts).map(site).join('')}`,
    );
    docker(
        'run',
        '-d',
        '--name',
        gateway,
        '--network',
        network,
        ...Object.values(gatewayPorts).flatMap((port) => ['-p', `127.0.0.1:${port}:${port}`]),
        '-v',
        `${caddyfile}:/etc/caddy/Caddyfile:ro,z`,
        'caddy:2-alpine',
    );

    for (const port of [...ports, ...Object.values(gatewayPorts)]) {
        for (let attempt = 0; ; attempt++) {
            if (
                await fetch(`http://127.0.0.1:${port}/readyz`).then(
                    (r) => r.ok,
                    () => false,
                )
            )
                break;
            if (attempt > 60) throw new Error(`replica on port ${port} never became ready`);
            await sleep(500);
        }
    }

    for (const processes of process.env.ONLY_SCALE_DOWN ? [] : [1, 4, 5]) {
        for (const users of [50, 200, 500, 1000]) {
            passed = (await step(users, processes)) && passed;
        }
    }
    // Scale down under load: the last of the 4 replicas goes away while requests are running on it.
    let stopSeconds = 0;
    const removal = sleep((seconds * 1000) / 3).then(async () => {
        const started = Date.now();
        await promisify(execFile)('docker', ['stop', replicas[3]]);
        stopSeconds = (Date.now() - started) / 1000;
    });
    console.log('next: one of 4 replicas is stopped during the step');
    passed = (await step(500, 4)) && passed;
    await removal;
    const prompt = stopSeconds < 8;
    passed &&= prompt;
    console.log(`${prompt ? 'ok  ' : 'FAIL'} docker stop took ${stopSeconds.toFixed(1)} s`);

    for (const name of [database, gateway, ...replicas.filter((_, index) => index !== 3)]) {
        const [running, oom] = docker(
            'inspect',
            '-f',
            '{{.State.Running}} {{.State.OOMKilled}}',
            name,
        )
            .trim()
            .split(' ');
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

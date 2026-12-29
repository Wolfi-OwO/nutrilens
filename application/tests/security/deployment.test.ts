import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

const read = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

describe('deployment hardening', () => {
    test('the application image does not run as root', () => {
        assert.match(read('infrastructure/Dockerfile'), /^USER node$/m);
    });

    test('the AI image ships without the Python installers', () => {
        assert.match(read('ai-server/Dockerfile'), /pip uninstall -y setuptools wheel pip/);
    });

    test('the development stacks publish their ports on loopback only', () => {
        for (const file of ['infrastructure/docker-compose.yml', 'application/docker-compose.yml']) {
            const published = read(file).match(/^\s+- ["'][\d.:]*\d+:\d+["']/gm) ?? [];
            assert.ok(published.length > 0, file);
            for (const port of published) assert.match(port, /127\.0\.0\.1:/, `${file}: ${port}`);
        }
    });

    test('production containers cannot gain privileges', () => {
        const compose = read('infrastructure/docker-compose.prod.yml');
        assert.equal(compose.match(/no-new-privileges:true/g)?.length, 2);
        assert.equal(compose.match(/cap_drop: \[ALL\]/g)?.length, 2);
    });

    test('third-party actions are pinned to a commit', () => {
        const directory = new URL('../../../.github/workflows/', import.meta.url);
        for (const file of readdirSync(directory)) {
            const workflow = read(`.github/workflows/${file}`);
            for (const [, action, ref] of workflow.matchAll(/uses:\s+([\w.-]+\/[\w./-]+)@(\S+)/g)) {
                if (/^(actions|github|docker)\//.test(action ?? '')) continue;
                assert.match(ref ?? '', /^[0-9a-f]{40}$/, `${file}: ${action ?? ''}`);
            }
        }
    });
});

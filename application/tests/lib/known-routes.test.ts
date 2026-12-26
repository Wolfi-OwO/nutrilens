import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { KNOWN_ROUTES, isKnownRoute } from '../../src/static-frontend.ts';

// The server answers any URL outside KNOWN_ROUTES with 404, so a route added to the client and forgotten here would
// work in the browser while telling crawlers the page does not exist.
describe('known routes', () => {
    it('lists exactly the paths apps/frontend/src/App.tsx declares', () => {
        const source = readFileSync(
            new URL('../../../frontend/src/App.tsx', import.meta.url),
            'utf8',
        );
        const declared = new Set<string>(['/']); // the index route of the app layout
        for (const m of source.matchAll(/<Route path="([^"*]+)"/g)) declared.add(m[1]!);
        assert.deepEqual([...declared].sort(), [...KNOWN_ROUTES].sort());
    });

    it('ignores a trailing slash and rejects made-up paths', () => {
        assert.equal(isKnownRoute('/plan/'), true);
        assert.equal(isKnownRoute('/'), true);
        assert.equal(isKnownRoute('/definitely/not/here'), false);
        assert.equal(isKnownRoute('/.env'), false);
    });
});

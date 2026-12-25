import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorized } from '../src/lib/basicAuth.ts';

const header = (s: string) => `Basic ${Buffer.from(s).toString('base64')}`;

test('basic auth accepts only the exact login and password', async () => {
  const ok = (h: string | null) => isAuthorized(h, 'admin', 'pä:ss');
  assert.equal(await ok(header('admin:pä:ss')), true);
  assert.equal(await ok(header('admin:pa:ss')), false);
  assert.equal(await ok(header('Admin:pä:ss')), false);
  assert.equal(await ok('Basic !!!'), false);
  assert.equal(await ok(null), false);
});

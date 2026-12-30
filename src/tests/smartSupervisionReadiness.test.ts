import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type Request } from 'express';
import { describe, it } from 'node:test';
import { createSmartSupervisionRouter } from '../routes/smartSupervisionRoutes.ts';
import type { EnrichedUser } from '../db/pgRepository.ts';
import type { SupervisionReadiness } from '../types/smartSupervision.ts';

interface AuthenticatedRequest extends Request {
  authUser?: EnrichedUser;
}

function makeUser(
  role_code: EnrichedUser['role_code'],
  login_mode: EnrichedUser['login_mode'] = 'STAFF'
): EnrichedUser {
  return {
    id: 'readiness-test-user',
    username: 'readiness-test',
    full_name: 'Readiness Test',
    position_title: '',
    email: 'readiness@example.invalid',
    phone: '',
    role_id: 'role-test',
    role_code,
    login_mode,
    is_active: true,
    created_at: new Date().toISOString()
  };
}

async function requestReadiness(
  user: EnrichedUser | null,
  getReadiness?: () => Promise<SupervisionReadiness>
) {
  const app = express();
  app.use((req, _res, next) => {
    if (user) (req as AuthenticatedRequest).authUser = user;
    next();
  });
  app.use(
    '/api/smart-supervision',
    createSmartSupervisionRouter({ getAuthUser: () => user, getReadiness })
  );
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address() as AddressInfo;
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/smart-supervision/setup/readiness`);
    return { status: response.status, text: await response.text() };
  } finally {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
}

const readyReport: SupervisionReadiness = {
  ready: true,
  checked_at: '2026-12-30T00:00:00.000Z',
  checks: [
    { id: 'database', label: 'Database', status: 'ready', message: 'Schema ready', action: '' },
    { id: 'drive', label: 'Drive', status: 'ready', message: 'Folder accessible', action: '' },
    { id: 'api', label: 'API', status: 'ready', message: 'Backend responding', action: '' }
  ]
};

describe('Smart Supervision readiness access and diagnostics', () => {
  it('requires authentication and rejects demo identities before probes', async () => {
    const anonymous = await requestReadiness(null, async () => readyReport);
    assert.equal(anonymous.status, 401);

    const demoAdmin = await requestReadiness(
      makeUser('SUPER_ADMIN', 'SANDBOX_DEMO'),
      async () => readyReport
    );
    assert.equal(demoAdmin.status, 403);
  });

  it('limits readiness probes to administrators', async () => {
    let probes = 0;
    const result = await requestReadiness(makeUser('TEACHER'), async () => {
      probes += 1;
      return readyReport;
    });
    assert.equal(result.status, 403);
    assert.equal(probes, 0);
  });

  it('returns readiness status and never returns raw probe errors', async () => {
    const ready = await requestReadiness(makeUser('SUPER_ADMIN'), async () => readyReport);
    assert.equal(ready.status, 200);
    assert.match(ready.text, /"ready":true/);

    const failed = await requestReadiness(makeUser('SUPER_ADMIN'), async () => {
      throw new Error('PRIVATE KEY: DO NOT DISCLOSE');
    });
    assert.equal(failed.status, 200);
    assert.match(failed.text, /"status":"ready","message":"backend ตอบกลับ/);
    assert.doesNotMatch(failed.text, /PRIVATE KEY|DO NOT DISCLOSE/);
  });
});

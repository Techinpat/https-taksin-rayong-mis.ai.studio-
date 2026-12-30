/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

function readFromRoot(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

describe('Security regression coverage', () => {
  it('does not contain hardcoded production credentials or Redis passwords', () => {
    const compose = readFromRoot('docker-compose.yml');
    assert.match(compose, /^\s+- JWT_SECRET=\$\{JWT_SECRET:\?JWT_SECRET is required\}$/m);
    assert.match(compose, /^\s+- POSTGRES_PASSWORD=\$\{POSTGRES_PASSWORD:\?POSTGRES_PASSWORD is required\}$/m);
    assert.match(compose, /^\s+- REDIS_PASSWORD=\$\{REDIS_PASSWORD:\?REDIS_PASSWORD is required\}$/m);
    assert.ok(compose.includes('pg_isready -U \\"$${POSTGRES_USER}\\" -d \\"$${POSTGRES_DB}\\"'));
  });

  it('student login contains no database-derived credential fallback', () => {
    const server = readFromRoot('server.ts');
    const loginStart = server.indexOf("app.post('/api/auth/student-login'");
    const loginEnd = server.indexOf("app.post('/api/auth/demo-login'", loginStart);
    assert.ok(loginStart >= 0 && loginEnd > loginStart);
    const loginRoute = server.slice(loginStart, loginEnd);
    assert.doesNotMatch(loginRoute, /fallbackCred|savedStudent\.citizen_id\s*\|\|\s*credential|existingByCode\.citizen_id\s*\|\|\s*existingByCode\.birth_date/);
    assert.match(loginRoute, /dbFindStudentForAuth\(studentCode,\s*credential\)/);
  });

  it('demo personas cannot receive or retain SUPER_ADMIN role', () => {
    const server = readFromRoot('server.ts');
    const bridge = readFromRoot('src/services/supabaseApiBridge.ts');
    assert.doesNotMatch(server.slice(server.indexOf("app.post('/api/auth/demo-login'"), server.indexOf("app.put('/api/auth/profile'", server.indexOf("app.post('/api/auth/demo-login'"))), /:\s*'SUPER_ADMIN'/);
    assert.doesNotMatch(bridge.slice(bridge.indexOf('export function enterSandboxDemo'), bridge.indexOf('export function', bridge.indexOf('export function enterSandboxDemo') + 1)), /:\s*'SUPER_ADMIN'/);
    assert.match(server, /caller\.login_mode === 'SANDBOX_DEMO'/);
    assert.match(server, /sandbox_mock: true/);
  });

  it('RLS migration denies anonymous and unauthenticated policy access', () => {
    const migration = readFromRoot('supabase/migrations/20261124_harden_rls_policies.sql');
    assert.doesNotMatch(migration, /auth\.uid\(\)\s+IS\s+NULL/i);
    assert.match(migration, /auth\.uid\(\)\s+IS\s+NOT\s+NULL/);
  });
});

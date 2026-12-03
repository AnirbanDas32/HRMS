import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { requirePermission } from '../src/middleware/authenticate.js';

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('health endpoint returns the documented payload', async () => {
  const response = await fetch(`${baseUrl}/api/v1/health`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: 'RMCS Backend is running',
    data: {
      status: 'healthy',
    },
  });
});

test('unknown routes return a JSON 404 response', async () => {
  const response = await fetch(`${baseUrl}/api/v1/not-found`);

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Route /api/v1/not-found not found',
  });
});

test('authentication endpoints validate input before touching the database', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Request body is invalid',
  });
});

test('invitation creation requires an authenticated user', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/invitations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'person@example.test', roleKey: 'employee' }),
  });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Authentication is required',
  });
});

test('employee directory requires an authenticated user', async () => {
  const response = await fetch(`${baseUrl}/api/v1/employees`);

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Authentication is required',
  });
});

test('leave requests require an authenticated user', async () => {
  const response = await fetch(`${baseUrl}/api/v1/leave/requests`);

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Authentication is required',
  });
});

test('leave balance adjustments require administrator authentication', async () => {
  const response = await fetch(`${baseUrl}/api/v1/leave/balances/adjustments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });

  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), {
    success: false,
    message: 'Authentication is required',
  });
});

test('refresh endpoint returns no session when no refresh cookie is present', async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/refresh`, { method: 'POST' });

  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
});

test('permission middleware rejects users without the required permission', () => {
  let capturedError;
  requirePermission('users:invite')(
    { auth: { permissions: ['employees:read'] } },
    {},
    (error) => {
      capturedError = error;
    },
  );

  assert.equal(capturedError.statusCode, 403);
  assert.equal(capturedError.message, 'You do not have permission to perform this action');
});

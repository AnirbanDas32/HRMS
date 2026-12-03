import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { test } from 'node:test';
import { createAccessToken, createOpaqueToken, hashOpaqueToken, verifyAccessToken } from '../src/utils/authTokens.js';
import { comparePassword, hashPassword } from '../src/utils/passwords.js';

test('access tokens are signed for one user and organization', () => {
  const user = {
    _id: new mongoose.Types.ObjectId(),
    organizationId: new mongoose.Types.ObjectId(),
  };
  const claims = verifyAccessToken(createAccessToken(user));

  assert.equal(claims.sub, user._id.toString());
  assert.equal(claims.organizationId, user.organizationId.toString());
  assert.equal(claims.tokenType, 'access');
});

test('opaque credentials are high-entropy values stored as hashes', () => {
  const token = createOpaqueToken();
  const tokenHash = hashOpaqueToken(token);

  assert.equal(token.length, 43);
  assert.equal(tokenHash.length, 64);
  assert.notEqual(tokenHash, token);
  assert.equal(hashOpaqueToken(token), tokenHash);
});

test('password utility stores a bcrypt hash and verifies only the original password', async () => {
  const password = 'Example-Safe-Password-2026';
  const passwordHash = await hashPassword(password);

  assert.notEqual(passwordHash, password);
  assert.match(passwordHash, /^\$2[aby]\$/);
  assert.equal(await comparePassword(password, passwordHash), true);
  assert.equal(await comparePassword('wrong-password', passwordHash), false);
});

test('password utility rejects bcrypt inputs above its byte limit', async () => {
  await assert.rejects(
    hashPassword(`${'a'.repeat(71)}é`),
    /72 UTF-8 bytes/,
  );
});

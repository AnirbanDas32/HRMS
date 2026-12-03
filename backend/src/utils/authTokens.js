import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { environment } from '../config/environment.js';

const issuer = 'rmcs-api';
const audience = 'rmcs-client';

export function createAccessToken(user) {
  return jwt.sign({
    organizationId: user.organizationId.toString(),
    tokenType: 'access',
  }, environment.accessTokenSecret, {
    subject: user._id.toString(),
    issuer,
    audience,
    expiresIn: environment.accessTokenTtlSeconds,
  });
}

export function verifyAccessToken(token) {
  const claims = jwt.verify(token, environment.accessTokenSecret, {
    issuer,
    audience,
  });

  if (typeof claims === 'string' || claims.tokenType !== 'access') {
    throw new Error('Invalid access token');
  }

  return claims;
}

export function createOpaqueToken() {
  return randomBytes(32).toString('base64url');
}

export function hashOpaqueToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

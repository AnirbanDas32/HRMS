import bcrypt from 'bcryptjs';
import { environment } from '../config/environment.js';

export async function hashPassword(password) {
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new RangeError('Password must be no more than 72 UTF-8 bytes');
  }

  return bcrypt.hash(password, environment.bcryptRounds);
}

export function comparePassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

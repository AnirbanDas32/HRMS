import assert from 'node:assert/strict';
import { test } from 'node:test';
import { employeeListQuerySchema } from '../src/validators/employeeValidators.js';

test('employee directory query applies pagination defaults and accepts filters', () => {
  assert.deepEqual(employeeListQuerySchema.parse({
    search: 'Maya',
    department: 'Executive',
    status: 'active',
  }), {
    search: 'Maya',
    department: 'Executive',
    status: 'active',
    page: 1,
    limit: 50,
  });
});

test('employee directory query rejects invalid status and excessive page size', () => {
  assert.equal(employeeListQuerySchema.safeParse({ status: 'inactive' }).success, false);
  assert.equal(employeeListQuerySchema.safeParse({ limit: '101' }).success, false);
});

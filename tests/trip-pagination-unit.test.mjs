import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPaginationMetadata,
  PaginationValidationError,
  parsePositiveInteger,
} from '../src/includes/pagination.js';

test('pagination defaults are valid', () => {
  assert.equal(parsePositiveInteger(undefined, 'page', 1, 1000000), 1);
  assert.equal(parsePositiveInteger(undefined, 'limit', 10, 100), 10);
});

test('pagination rejects invalid values', () => {
  for (const value of ['0', '-1', 'abc', '1.5', '1e2']) {
    assert.throws(
      () => parsePositiveInteger(value, 'page', 1, 1000000),
      PaginationValidationError,
    );
  }
  assert.throws(
    () => parsePositiveInteger('101', 'limit', 10, 100),
    PaginationValidationError,
  );
});

test('pagination metadata handles exact and empty results', () => {
  assert.deepEqual(
    buildPaginationMetadata({ page: 2, limit: 10, total: 25 }),
    {
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasPreviousPage: true,
      hasNextPage: true,
    },
  );
  assert.deepEqual(
    buildPaginationMetadata({ page: 99, limit: 10, total: 0 }),
    {
      page: 99,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    },
  );
});

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PIVOT_CONTRACT_VERSION } from '../src/index.js'

test('PIVOT_CONTRACT_VERSION — exported as a positive integer a consumer can pin', () => {
  assert.equal(typeof PIVOT_CONTRACT_VERSION, 'number')
  assert.ok(Number.isInteger(PIVOT_CONTRACT_VERSION) && PIVOT_CONTRACT_VERSION >= 1)
})

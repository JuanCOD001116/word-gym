// The contract and the instructions of the agents.
import assert from 'node:assert/strict';
import test from 'node:test';
import { instructions, schemaOf, student } from '../../src/agent/prompts.js';
import { contract } from '../support/fake-model.mjs';

test('the contract and the instructions are read from the vault', () => {
  assert.deepEqual(schemaOf(contract, 'diagnosis').properties.cause.enum, Object.keys(contract.causes));
  assert.throws(() => instructions('## identity\nA', 'chat'), /sections/);
  assert.equal(
    student({ a: 1, last_attempts: [{ item: 'old' }] }, [{ item: 'new', given: 'x' }]).last_attempts.length,
    2,
  );
});

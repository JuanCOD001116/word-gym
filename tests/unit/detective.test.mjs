// Why he failed: first the code, and only then a model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Team } from '../../src/agent/coach.js';
import { readDiagnosis } from '../../src/agent/diagnosis.js';
import { knownCause, worthAsking } from '../../src/agent/known.js';
import { contract, memory } from '../support/fake-model.mjs';

const exam = { causes: { ...contract.causes, ear: 'Your ear', reading: 'Too fast' } };
const attempt = (o) => ({ id: 'x', item: 'scarce', kind: 'gap', given: 'rare', want: 'scarce', slips: [], ...o });
test('the code explains alone what it can know', () => {
  assert.equal(knownCause(attempt({ given: 'no idea' }), [], contract).cause, 'new');
  assert.equal(knownCause(attempt({ given: 'scarse' }), [], contract).cause, 'spelling');
  assert.equal(
    knownCause(
      attempt({ given: 'i went', slips: [{ kind: 'capital letter', rule: 'capital I', wrong: 'i', right: 'I' }] }),
      [],
      contract,
    ).rule_name,
    'capital I',
  );
  assert.match(
    knownCause(attempt({ given: 'despite', reason: 'it needs a noun after it' }), [], contract).why,
    /needs a noun/,
  );
  assert.match(
    knownCause(
      attempt({}),
      [{ id: 'y', item: 'scarce', given: 'Rare', cause: 'mixed-up', why: 'They look the same.' }],
      contract,
    ).why,
    /same answer as last time/,
  );
  assert.match(
    knownCause(attempt({ kind: 'reading-tfn', given: 'True', want: 'Not given' }), [], exam).why,
    /never says it/,
  );
  assert.match(knownCause(attempt({ kind: 'listening', given: '50', want: '15' }), [], exam).rule, /fifTEEN/);
  assert.match(
    knownCause(attempt({ kind: 'choose', mixed: { item: 'rare', meaning: 'not common' } }), [], contract).why,
    /"rare", and that is "not common"/,
  );
  assert.equal(knownCause(attempt({}), [], contract), null); // here somebody has to think
});
test('it asks for help only when it teaches something', () => {
  assert.equal(worthAsking([attempt({})], []), false);
  assert.equal(worthAsking([attempt({}), attempt({ id: 'z' })], []), true);
  assert.equal(worthAsking([attempt({})], [{ item: 'Scarce' }]), true);
});
test('a diagnosis only keeps what is complete and belongs to an attempt', () => {
  const x = {
    n: 1,
    cause: 'mixed-up',
    confidence: 'high',
    why: 'Because.',
    rule: 'r',
    rule_name: 'Rare',
    trick: 't',
    check: { sentence: 'It is ____.', answer: 'scarce', wrong: ['rare', 'Scarce'], because: 'b' },
  };
  const o = readDiagnosis(
    {
      items: [x, { ...x, n: 9 }, { ...x, n: 2, cause: 'magic' }],
      pattern: { name: 'p', evidence: '', advice: '' },
      next: { activity: 'dance' },
    },
    [attempt({}), attempt({ id: 'z' })],
    contract,
  );
  assert.equal(o.items.length, 1);
  assert.deepEqual(o.items[0].check.wrong, ['rare']);
  assert.equal(o.pattern, null);
  assert.equal(o.next, null);
  assert.throws(() => readDiagnosis({ items: [] }, [], contract));
});
test('the team looks first and only then asks', () => {
  const team = new Team({
    client: {},
    memory: memory(),
    book: () => ({ text: '## identity\nA\n## diagnose\nB', contract, config: { team: {} } }),
    kinds: [],
  });
  const o = team.look([attempt({ given: 'scarse' }), attempt({ id: 'z' })]);
  assert.deepEqual([o.items.length, o.unknown.length, o.ask], [1, 1, false]);
});

// The rules of the project that a linter does not check: no circles, each module says what it is, and the guide is true.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const source = join(root, 'src');

const modules = readdirSync(source, { recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => join(source, file));

const importsOf = (file) =>
  [...readFileSync(file, 'utf8').matchAll(/^(?:import|export)[^;]*?from '(\.[^']+)'/gm)]
    .map(([, path]) => join(dirname(file), path))
    .filter((path) => path.endsWith('.js'));

/** The first circle that it finds: [a, b, c, a]. */
function findCircle(graph) {
  const finished = new Set();
  function visit(file, path) {
    if (path.includes(file)) return [...path.slice(path.indexOf(file)), file];
    if (finished.has(file)) return null;
    for (const next of graph.get(file)) {
      const circle = visit(next, [...path, file]);
      if (circle) return circle;
    }
    finished.add(file);
    return null;
  }
  for (const file of graph.keys()) {
    const circle = visit(file, []);
    if (circle) return circle.map((one) => relative(source, one));
  }
  return null;
}

test('every import exists, and there are no circles', () => {
  const graph = new Map(modules.map((file) => [file, importsOf(file)]));
  for (const [file, imports] of graph) {
    for (const path of imports) assert.ok(graph.has(path), `${relative(root, file)} imports ${relative(root, path)}`);
  }
  assert.equal(findCircle(graph), null);
});

test('every module says what it is in its first line', () => {
  for (const file of modules) assert.match(readFileSync(file, 'utf8'), /^\/\/ \S.{10,}/, relative(root, file));
});

test('every file that the guide names is really there', () => {
  const guide = join(root, 'docs/ARQUITECTURA.md');
  const links = [...readFileSync(guide, 'utf8').matchAll(/\]\((\.\.?\/[^)#]+)\)/g)].map(([, path]) => path);
  assert.ok(links.length > 30);
  for (const path of new Set(links)) assert.ok(existsSync(join(dirname(guide), path)), path);
});

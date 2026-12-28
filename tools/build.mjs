// Makes the page: one index.html with the styles and the program inside, which is what GitHub Pages serves.
//   node tools/build.mjs          writes index.html
//   node tools/build.mjs --check  fails if index.html is not up to date
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = join(root, 'src');
const output = join(root, 'index.html');

const STYLES = ['base', 'header', 'screens', 'questions', 'skills', 'coach-session-exam'];

const OPTIONS = {
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
};

const bundle = (options) => buildSync({ ...OPTIONS, ...options }).outputFiles[0].text;

function modules(folder = source) {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((file) => file.isFile() && file.name.endsWith('.js'))
    .map((file) => relative(source, join(file.parentPath, file.name)))
    .sort();
}

/** The tests can read everything that a module exports, by its name: window.T('state.words.length'). */
function testEntry() {
  const files = modules().filter((file) => file !== 'main.js');
  return `
    import './main.js';
    ${files.map((file, i) => `import * as m${i} from './${file}';`).join('\n')}
    const all = [${files.map((_, i) => `m${i}`).join(', ')}];
    const owner = (name) => all.find((module) => name in module);
    const scope = new Proxy({}, { has: (_, name) => typeof name === 'string' && !!owner(name), get: (_, name) => owner(name)?.[name] });
    window.T = (code) => new Function('scope', 'code', 'with (scope) { return eval(code) }')(scope, code);`;
}

const program = ({ test }) =>
  test
    ? bundle({ stdin: { contents: testEntry(), resolveDir: source } })
    : bundle({ entryPoints: [join(source, 'main.js')], minify: true });

export function build({ test = false } = {}) {
  const css = STYLES.map((name) => readFileSync(join(source, 'styles', `${name}.css`), 'utf8')).join('');
  const parts = {
    css: `<style>\n${css}</style>`,
    js: `<script>\n${program({ test }).replaceAll('</script', '<\\/script')}</script>`,
  };
  const page = readFileSync(join(source, 'page.html'), 'utf8').replace(/<!-- (css|js) -->/g, (_, part) => parts[part]);
  if (!page.includes(parts.css) || !page.includes(parts.js)) {
    throw new Error('page.html needs one place for css and one for js');
  }
  return page;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = build();
  if (!process.argv.includes('--check')) {
    writeFileSync(output, page);
    console.log(`index.html: ${Math.round(page.length / 1024)} KB`);
  } else if (readFileSync(output, 'utf8') !== page) {
    console.error('index.html is old. Run: npm run build');
    process.exitCode = 1;
  } else console.log('index.html is up to date');
}

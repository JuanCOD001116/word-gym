// Joins src/ into one index.html, which is what GitHub Pages serves.
//   node build.mjs          writes index.html
//   node build.mjs --check  fails if index.html is not up to date
// The files in src/js share one scope and go in the order of their number.
// src/agent is made of modules that know nothing about the page: esbuild joins them into one object, Agent.
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';

const root = new URL('.', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const all = folder => readdirSync(new URL(folder, root)).filter(f => !f.startsWith('.')).sort();

const agent = () => buildSync({entryPoints: [fileURLToPath(new URL('src/agent/index.mjs', root))], bundle: true, write: false, format: 'iife', globalName: 'Agent', target: 'es2022', charset: 'utf8', legalComments: 'none'}).outputFiles[0].text;

export function build({test = false} = {}) {
  const css = all('src/css/').map(f => read('src/css/' + f)).join('');
  const js = all('src/js/').map(f => `/* ${f} */\n` + read('src/js/' + f)).join('');
  const hook = test ? 'window.T=s=>eval(s);\n' : ''; // the tests can look inside
  const page = read('src/page.html').replace('<!-- css -->', () => `<style>\n${css}</style>`)
    .replace('<!-- js -->', () => `<script>\n{\n/* src/agent */\n${agent()}${js.replace("const say=t=>", () => hook + "const say=t=>")}}\n</script>`);
  if (/<!-- (css|js) -->/.test(page)) throw new Error('page.html needs one place for css and one for js');
  return page;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const page = build();
  if (process.argv.includes('--check')) {
    if (read('index.html') !== page) { console.error('index.html is old. Run: node build.mjs'); process.exit(1); }
    console.log('index.html is up to date');
  } else { writeFileSync(new URL('index.html', root), page); console.log(`index.html: ${Math.round(page.length / 1024)} KB`); }
}

// A small copy of GitHub and of Gemini, and the app that uses them. Only for the tests.
//   /app       the page with window.T, to look inside        /        the page as it is published
//   /reset     a new vault                                   /mode    makes Gemini fail: minute, day, down
//   /calls     the models that were asked                    /inbox   what the app has saved
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { build } from '../../tools/build.mjs';
import { answer, chat } from './gemini.mjs';
import { newVault } from './vault.mjs';

const PORT = 8124;
const KEY = 'Bearer key';
const root = new URL('../..', import.meta.url);

const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  json: 'application/json',
  png: 'image/png',
  woff2: 'font/woff2',
  webmanifest: 'application/manifest+json',
};

const FAILURES = {
  minute: [429, { error: { message: 'GenerateRequestsPerMinutePerProjectPerModel' } }],
  day: [429, { error: { message: 'GenerateRequestsPerDayPerProjectPerModel' } }],
  down: [503, {}],
};

const BACKUP = { url: 'https://backup.example', pass: 'pass', until: '2999-01-01' };

let files = newVault();
let mode = 'ok';
let calls = [];

const json = (value, code = 200) => ({ code, body: JSON.stringify(value) });
const notFound = () => json({}, 404);

function file(path) {
  const url = new URL(`.${path}`, root);
  if (!existsSync(url)) return notFound();
  return { code: 200, body: readFileSync(url), type: TYPES[path.split('.').pop()] };
}

function reset() {
  files = newVault();
  mode = 'ok';
  calls = [];
  return json({});
}

function setMode(url) {
  mode = url.searchParams.get('is');
  if (url.searchParams.has('backup')) files['00-System/agent/backup.json'] = JSON.stringify(BACKUP);
  calls = [];
  return json({});
}

const inbox = () =>
  Object.entries(files)
    .filter(([path]) => path.includes('app-inbox'))
    .map(([, text]) => JSON.parse(text));

/** The backup in Cloudflare has the same form, another door, and it does not fail with Gemini. */
function gemini(path, body, { authorization }) {
  const isBackup = path.includes('/backup:');
  if (isBackup && authorization !== 'Bearer pass') return json({}, 401);
  calls.push(path.split('/').pop());
  if (FAILURES[mode] && !isBackup) {
    const [code, error] = FAILURES[mode];
    return json(error, code);
  }
  const { tools, contents, systemInstruction } = JSON.parse(body);
  const content = tools
    ? { role: 'model', parts: chat(contents) }
    : { parts: [{ text: JSON.stringify(answer(systemInstruction.parts[0].text, contents[0].parts)) }] };
  return json({ candidates: [{ content }] });
}

function github(path, body, { method, headers }) {
  const [, name] = path.match(/^\/repos\/me\/vault\/contents\/(.+)$/) || [];
  if (!name || headers.authorization !== KEY) return json({}, 401);
  if (method === 'PUT') {
    files[name] = Buffer.from(JSON.parse(body).content, 'base64').toString('utf8');
    return json({}, 201);
  }
  if (files[name] !== undefined) {
    return headers.accept.includes('github+json') ? json({ sha: 'x' }) : { code: 200, body: files[name] };
  }
  const inside = Object.keys(files).filter((path) => path.startsWith(`${name}/`));
  return inside.length ? json(inside.map((path) => ({ name: path.split('/').pop() }))) : notFound();
}

const PAGES = {
  '/': () => file('/index.html'),
  '/app': () => ({ code: 200, body: build({ test: true }), type: TYPES.html }),
  '/reset': reset,
  '/mode': setMode,
  '/calls': () => json(calls),
  '/inbox': () => json(inbox()),
};
const PUBLIC_FILES = /^\/(sw\.js|manifest\.webmanifest|icons\/[a-z0-9]+\.png|fonts\/lexend\.woff2|ipa\/[\w./-]+)$/;

function respond(request, url, body) {
  const path = decodeURIComponent(url.pathname);
  if (request.method === 'OPTIONS') return { code: 204, body: '' };
  if (PAGES[path]) return PAGES[path](url);
  if (PUBLIC_FILES.test(path)) return file(path);
  if (path.startsWith('/v1beta/')) return gemini(path, body, request.headers);
  return github(path, body, request);
}

http
  .createServer(async (request, response) => {
    let sent = '';
    for await (const piece of request) sent += piece;
    const { code, body, type = TYPES.json } = respond(request, new URL(request.url, 'http://x'), sent);
    response.writeHead(code, {
      'Content-Type': type,
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': '*',
    });
    response.end(body);
  })
  .listen(PORT, '127.0.0.1');

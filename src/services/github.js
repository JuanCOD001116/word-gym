// The door to his repository.
import { forgetCopy, keepCopy, readCopy } from './offline-copy.js';
import { state } from '../store/state.js';

export const pagesOwner = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';

const GITHUB_API = window.WG_API || 'https://api.github.com';

async function askGithub(path, opt) {
  const response = await fetch(`${GITHUB_API}/repos/${state.connection.repo}/contents/${path}`, {
    cache: 'no-store',
    ...opt,
    headers: {
      Authorization: `Bearer ${state.connection.token}`,
      Accept: opt.accept || 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok) {
    const error = new Error(response.status);
    error.status = response.status;
    throw error;
  }
  return response;
}

const LONGEST_WAIT = 60000; // with a very bad signal, it is better to try again than to wait for ever

/** The last version of a file, and its copy stays on this device. The browser only downloads it if it has changed. */
export async function freshFile(path, opt = {}) {
  const { repo } = state.connection;
  try {
    const response = await askGithub(path, { cache: 'no-cache', signal: AbortSignal.timeout(LONGEST_WAIT), ...opt });
    if (!opt.accept) keepCopy(repo, path, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    if (error.status === 404) forgetCopy(repo, path);
    throw error;
  }
}

/** Any other thing: an audio, or saving something. */
export const githubFile = (path, opt = {}) => askGithub(path, opt);

/** For what almost never changes: the copy at once, and the last version for the next time. */
export async function copyFirst(path) {
  const copy = await readCopy(state.connection.repo, path);
  const fresh = freshFile(path);
  if (!copy) return fresh;
  fresh.catch(() => {});
  return copy;
}

export const explainGithubError = (error) =>
  error.status === 401
    ? 'GitHub does not accept this key. It may have expired. Create a new one and paste it in Settings.'
    : error.status === 403
      ? 'This key cannot write in your repository, or GitHub is asking to slow down. Check that it has "Contents: Read and write".'
      : error.status === 404
        ? 'I cannot find your repository with this key. Check the name and that the key includes this repository.'
        : 'I cannot reach GitHub. Check your connection and try again.';

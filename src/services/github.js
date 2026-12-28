// The door to his repository.
import { state } from '../store/state.js';

export const pagesOwner = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';

const GITHUB_API = window.WG_API || 'https://api.github.com';

export async function githubFile(path, opt = {}) {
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

export const explainGithubError = (error) =>
  error.status === 401
    ? 'GitHub does not accept this key. It may have expired. Create a new one and paste it in Settings.'
    : error.status === 403
      ? 'This key cannot write in your repository, or GitHub is asking to slow down. Check that it has "Contents: Read and write".'
      : error.status === 404
        ? 'I cannot find your repository with this key. Check the name and that the key includes this repository.'
        : 'I cannot reach GitHub. Check your connection and try again.';

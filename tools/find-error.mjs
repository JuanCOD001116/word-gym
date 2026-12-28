// Which file an error of the published page comes from. The errors are in 00-System/app-errors.jsonl of the vault.
//   node tools/find-error.mjs 1532:80231 3fc769fd8d9     the place and the version that the error says
import { SourceMap } from 'node:module';
import { build, sourceMap } from './build.mjs';

/** The line and the column of the page → the file, the line and the column of the code. */
export function findError(place, page = build(), map = sourceMap()) {
  const [line, column] = place.split(':').map(Number);
  const linesBefore = page.slice(0, page.indexOf('<script>')).split('\n').length; // the program starts in the next one
  const { originalSource, originalLine, originalColumn } = new SourceMap(map).findEntry(
    line - linesBefore - 1,
    column - 1,
  );
  return originalSource && `${originalSource.replace(/^.*?src\//, 'src/')}:${originalLine + 1}:${originalColumn + 1}`;
}

if (process.argv[1] === import.meta.filename) {
  const [place, version] = process.argv.slice(2);
  if (!/^\d+:\d+$/.test(place || '')) {
    console.error('Write the place of the error: node tools/find-error.mjs 1532:80231 3fc769fd8d9');
    process.exit(1);
  }
  const page = build();
  if (version && !page.includes(version)) {
    console.error(`This code is not the version ${version}. Find its commit and go there first:`);
    console.error(`  git log --oneline -S${version} -- index.html`);
    process.exit(1);
  }
  console.log(findError(place, page) || 'There is no code in that place.');
}

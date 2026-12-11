import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const docsDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(docsDirectory, '..');
const destination = resolve(process.argv[2] ?? join(repositoryRoot, '.pages-source'));
const repository = process.env.GITHUB_REPOSITORY ?? 'erdemhglu/fatura';
const defaultBranch = process.env.GITHUB_DEFAULT_BRANCH ?? 'main';
const pagesBasePath = process.env.PAGES_BASE_PATH ?? '';

await mkdir(destination, { recursive: true });
for (const entry of await readdir(docsDirectory, { withFileTypes: true })) {
  if (entry.name === 'build.mjs') continue;
  await cp(join(docsDirectory, entry.name), join(destination, entry.name), { recursive: true });
}

const readme = await readFile(join(repositoryRoot, 'README.md'), 'utf8');
const linkedReadme = readme.replace(/(!?\[[^\]]*\])\(([^\s)]+)(?:\s+"[^"]*")?\)/g, (match, label, target) => {
  if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(target)) return match;
  const [filePath, ...anchorParts] = target.split('#');
  const decodedPath = decodeURIComponent(filePath ?? '');
  const repositoryPath = relative(repositoryRoot, resolve(repositoryRoot, decodedPath)).replaceAll('\\', '/');
  if (repositoryPath.startsWith('../') || repositoryPath === '..') return match;
  const anchor = anchorParts.length ? `#${anchorParts.join('#')}` : '';
  const githubUrl = `https://github.com/${repository}/blob/${defaultBranch}/${repositoryPath}${anchor}`;
  return `${label}(${githubUrl})`;
});

const includeDirectory = join(destination, '_includes');
await mkdir(includeDirectory, { recursive: true });
await writeFile(join(includeDirectory, 'readme.md'), linkedReadme, 'utf8');

const configPath = join(destination, '_config.yml');
const config = await readFile(configPath, 'utf8');
await writeFile(configPath, `${config.trimEnd()}\nbaseurl: "${pagesBasePath}"\n`, 'utf8');

console.log(`Prepared Pages source at ${destination}`);

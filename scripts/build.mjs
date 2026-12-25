// Builds the site into dist/: draws the pages from the starting content and bundles the upload helper.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import glyphs from '../public/glyphs.js';
import { useGlyphs } from '../public/sign.js';
import { seed } from '../public/seed.js';
import { homePage, orderPage, sheet } from '../public/render.js';

useGlyphs(glyphs);
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true, filter: (path) => !path.endsWith('shell.html') });
const shell = await readFile('public/shell.html', 'utf8');
const pages = {
  index: { page: 'home', title: 'The Sweet Tooth &amp; Catering, Bed-Stuy', site: homePage(seed, { stamp: false }),
    description: 'Sweet potato cheesecake, shrimp po’boys, soul food sides, custom cakes and catering at 376 Marcus Garvey Blvd, Brooklyn.' },
  'order-status': { page: 'order-status', title: 'Your catering order | Sweet Tooth', site: orderPage(seed, { state: 'loading' }).replace('Looking up order …', 'Loading…'), description: 'Check on a catering order from Sweet Tooth.' }
};
for (const [name, values] of Object.entries(pages)) {
  const filled = { sheet: sheet(seed), ...values };
  await writeFile('dist/' + name + '.html', shell.replace(/\{\{(\w+)\}\}/g, (token, key) => filled[key] ?? token));
}

// Direct browser uploads to Vercel Blob, used by the editor once storage is connected.
await build({ entryPoints: ['scripts/blob-entry.js'], bundle: true, format: 'esm', platform: 'browser', minify: true, outfile: 'dist/vendor/blob-upload.js', logLevel: 'warning' });

// Every deploy gets fresh file addresses, so browsers never run an old copy of the site or the editor.
const version = (process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())).slice(0, 10);
for (const name of (await readdir('dist')).filter((file) => /\.(html|js)$/.test(file))) {
  const source = await readFile('dist/' + name, 'utf8');
  const next = name.endsWith('.html')
    ? source.replace(/((?:src|href)=")((?:app|dashboard)\.js|(?:styles|dashboard)\.css)"/g, '$1$2?v=' + version + '"')
    : source.replace(/((?:from\s+|import\())'(\.\/[a-z-]+\.js)'/g, "$1'$2?v=" + version + "'");
  if (next !== source) await writeFile('dist/' + name, next);
}

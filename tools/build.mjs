// Copies only what the website needs into dist/, the folder that gets published.
// Everything else stays in the private source repo: raw photos, tools, tests, notes and history.
//   npm run build                     (set SITE_URL to publish under a different address)
import { cpSync, rmSync, mkdirSync, readdirSync, statSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
const PUBLISH = ['index.html', '.nojekyll', 'css', 'js', 'vendor', 'assets', 'projects', 'recruiters'];
const SKIP = [/^assets\/plates\/manifest\.json$/, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/];
// a last line of defence: the build stops if any of these ever reach a published page again
const PRIVATE = [/0927[\s-]?085[\s-]?5245/, /\+?63[\s-]?927[\s-]?085[\s-]?5245/];
const LIVE_URL = 'https://bontojamesrod.github.io/porti/';

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

export function build({ siteUrl = process.env.SITE_URL || LIVE_URL, quiet = false } = {}) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out);
  for (const item of PUBLISH) {
    const from = join(root, item);
    if (!existsSync(from)) continue;
    cpSync(from, join(out, item), { recursive: true, filter: (src) => !SKIP.some((re) => re.test(relative(root, src).replaceAll('\\', '/'))) });
  }
  let bytes = 0;
  const files = walk(out);
  for (const f of files) {
    const rel = relative(out, f).replaceAll('\\', '/');
    if (['.html', '.css', '.js', '.json'].includes(extname(f))) {
      let text = readFileSync(f, 'utf8');
      if (extname(f) === '.html') {
        text = text.replace(/<!--[\s\S]*?-->\n?/g, ''); // notes to the developer stay in the source
        if (siteUrl !== LIVE_URL) text = text.replaceAll(LIVE_URL, siteUrl);
      }
      const leak = PRIVATE.find((re) => re.test(text));
      if (leak) throw new Error(`Private detail found in ${rel} (${leak}). Remove it before publishing.`);
      writeFileSync(f, text);
    }
    bytes += statSync(f).size;
  }
  if (!quiet) console.log(`dist/: ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB, ready to publish at ${siteUrl}`);
  return { files: files.length, bytes };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) build();

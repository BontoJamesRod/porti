// Publishes the website to the public site repository as one fresh commit, so the public repo
// holds the site and nothing else: no source, no tools, no history of earlier versions.
//   npm run deploy -- https://github.com/BontoJamesRod/porti.git
// The public repo's history is replaced on every deploy; that is the point. Never aim this at
// the source repo (it refuses to).
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const git = (args, cwd = root) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const same = (a, b) => a.replace(/\.git$/, '').replace(/\/$/, '').toLowerCase() === b.replace(/\.git$/, '').replace(/\/$/, '').toLowerCase();

const target = process.argv[2] || process.env.SITE_REPO;
if (!target) {
  console.error('Say where to publish:  npm run deploy -- https://github.com/<you>/<public-site-repo>.git');
  process.exit(1);
}
let source = '';
try { source = git(['remote', 'get-url', 'origin']); } catch { /* no remote */ }
if (source && same(source, target)) {
  console.error(`Refusing: ${target} is this source repository. Publish to the separate public site repo.`);
  process.exit(1);
}

build();
const name = (() => { try { return git(['config', 'user.name']); } catch { return 'Site deploy'; } })();
const email = (() => { try { return git(['config', 'user.email']); } catch { return 'deploy@localhost'; } })();
git(['init', '-q', '-b', 'main'], dist);
git(['add', '-A'], dist);
git(['-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-q', '-m', `Publish site ${new Date().toISOString().slice(0, 10)}`], dist);
git(['push', '--force', '--quiet', target, 'main'], dist);
console.log(`Published to ${target} (one commit, no history).`);

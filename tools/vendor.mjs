// Copies the runtime libraries and fonts from node_modules into vendor/.
// Run after `npm install`:  npm run vendor
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => join(root, 'node_modules', p);
const files = {
  'gsap/dist/gsap.min.js': 'gsap.min.js',
  'gsap/dist/ScrollTrigger.min.js': 'ScrollTrigger.min.js',
  'gsap/dist/SplitText.min.js': 'SplitText.min.js',
  'gsap/dist/Draggable.min.js': 'Draggable.min.js',
  'gsap/dist/InertiaPlugin.min.js': 'InertiaPlugin.min.js',
  'gsap/dist/ScrambleTextPlugin.min.js': 'ScrambleTextPlugin.min.js',
  'gsap/dist/CustomEase.min.js': 'CustomEase.min.js',
  'lenis/dist/lenis.min.js': 'lenis.min.js',
  'lenis/dist/lenis.css': 'lenis.css',
  '@fontsource/newsreader/files/newsreader-latin-400-normal.woff2': 'fonts/newsreader-latin-400-normal.woff2',
  '@fontsource/newsreader/files/newsreader-latin-500-normal.woff2': 'fonts/newsreader-latin-500-normal.woff2',
  '@fontsource/newsreader/files/newsreader-latin-400-italic.woff2': 'fonts/newsreader-latin-400-italic.woff2', // case studies
  '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2': 'fonts/ibm-plex-mono-latin-400-normal.woff2',
};
for (const [from, to] of Object.entries(files)) {
  const dest = join(root, 'vendor', to);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(nm(from), dest);
  console.log('vendor/' + to);
}

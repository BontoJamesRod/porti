// Browser checks for the things that have broken before.
//   npm test          checks the source folder
//   npm run test:dist builds dist/ and checks it exactly as it will be published
// First time on a new computer: npm install, then npx playwright install chromium
// Each check names the bug it guards against, so a failure says what came back.
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../tools/serve.mjs';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SITE = process.argv[2] || '';                       // '' = the source folder, 'dist' = the built site
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', SITE);
const PORT = 5199;
const URL = `http://localhost:${PORT}/`;
const PAGES = ['', 'recruiters/', 'projects/mayon-radar-watch/', 'projects/firstpr/', 'projects/accelerate-tms/', 'projects/tesda-nc3/'];
const FIRST_SCREEN_BUDGET_MB = 2; // was 4.5 MB when every section's pictures loaded on arrival
const PHONE = /0927[\s-]?085[\s-]?5245|639270855245/;

const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `\n      ${detail}` : ''}`); };
const watch = (page, problems) => {
  page.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url().replace(URL, '/')}`); });
};
const axe = async (page) => {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((v) => `${v.id} ×${v.nodes.length}`));
};
const scrollToReel = (page, name, f) => page.evaluate(([n, f]) => {
  const el = document.querySelector(`[data-reel="${n}"]`);
  window.scrollTo(0, el.offsetTop + (el.offsetHeight - innerHeight) * f);
}, [name, f]);

console.log(`Checking ${SITE ? SITE + '/ (as published)' : 'the source folder'}\n`);
const server = await serve(PORT, DIR);
const browser = await chromium.launch();
try {
  // ── every page loads cleanly, passes the accessibility audit, and keeps private details off it
  for (const path of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const problems = []; watch(page, problems);
    await page.goto(URL + path);
    await page.waitForTimeout(path ? 1000 : 6500);
    const violations = await axe(page);
    check(`/${path}: loads without errors or missing files`, !problems.length, problems.join(' | '));
    check(`/${path}: no accessibility violations`, !violations.length, violations.join(', '));
    check(`/${path}: no personal phone number on the page`, !PHONE.test(await page.content()));
    await page.close();
  }

  // ── home page, full motion
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const t0 = Date.now();
  await page.goto(URL);
  await page.waitForFunction(() => !document.querySelector('.darkroom'), null, { timeout: 8000 }).catch(() => {});
  const introMs = Date.now() - t0;
  // what the page itself recorded downloading by the time the intro clears (look-ahead comes after)
  const bytes = await page.evaluate(() => [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')].reduce((a, e) => a + (e.encodedBodySize || 0), 0));
  await page.waitForTimeout(3000);
  check(`intro clears quickly (${(introMs / 1000).toFixed(1)}s, limit 5s)`, introMs < 5000);
  check(`first screen under ${FIRST_SCREEN_BUDGET_MB} MB (${(bytes / 1e6).toFixed(2)} MB)`, bytes < FIRST_SCREEN_BUDGET_MB * 1e6, 'pictures for lower sections are loading before anyone scrolls to them');
  const prints = await page.evaluate(() => ({
    hero: [...document.querySelectorAll('[data-reel="hero"] .print')].map((n) => getComputedStyle(n).pointerEvents === 'auto' && n.tabIndex === 0),
    elsewhere: [...document.querySelectorAll('.reel:not(.reel--hero) .print')].filter((n) => n.tabIndex >= 0).length,
  }));
  check('first-page work prints are dealt and clickable', prints.hero.length > 0 && prints.hero.every(Boolean), JSON.stringify(prints));
  check('prints in other sections stay out of the tab order', prints.elsewhere === 0, `${prints.elsewhere} focusable while invisible`);
  const share = await page.evaluate(() => document.querySelector('meta[property="og:image"]').content);
  check('share image is an absolute URL to a file that exists', /^https:\/\//.test(share) && existsSync(join(DIR, share.split('/porti/')[1] || '')), share);

  // a print in a section opens into the scene
  await scrollToReel(page, 'about', 0.6); await page.waitForTimeout(1800);
  const cap = () => page.evaluate(() => document.querySelector('[data-reel="about"] .reel__cap').textContent);
  const before = await cap();
  const box = await page.locator('[data-reel="about"] .print').first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(1800);
  check('clicking a print in a section opens it into the scene', (await cap()) !== before);

  // a work print on the first page opens its case study (after its crash zoom)
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(1500);
  const work = await page.locator('[data-reel="hero"] .print').first().boundingBox();
  await Promise.all([page.waitForURL(/\/projects\//, { timeout: 5000 }).catch(() => {}), page.mouse.click(work.x + work.width / 2, work.y + work.height / 2)]);
  check('clicking a work print on the first page opens its case study', /\/projects\/[a-z-]+\//.test(page.url()), page.url());
  await page.goBack(); await page.waitForTimeout(1500);
  check('coming back from a case study leaves no zoomed copy over the page', await page.evaluate(() => !document.querySelector('.fly, .fly-veil')));
  await page.close();

  // ── a PC set to reduce motion (Windows "Animation effects" off)
  const calmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const calm = await calmCtx.newPage();
  await calm.goto(URL); await calm.waitForTimeout(2500);
  const c = await calm.evaluate(() => ({ calm: document.documentElement.classList.contains('calm'), note: !!document.querySelector('.motion-note'), title: getComputedStyle(document.querySelector('h1')).opacity }));
  check('reduce-motion PC gets calm mode with the note, not a frozen page', c.calm && c.note && c.title === '1', JSON.stringify(c));
  await calm.click('.motion-note [data-mode="full"]'); await calm.waitForLoadState('load'); await calm.waitForTimeout(1500);
  check('"Turn on full motion" switches it to full motion', await calm.evaluate(() => document.documentElement.classList.contains('js-motion')));
  await calmCtx.close();

  // ── the page script fails to load: words must still show
  const blocked = await browser.newPage();
  await blocked.route('**/js/main.js', (r) => r.abort());
  await blocked.goto(URL); await blocked.waitForTimeout(1000);
  check('with the page script blocked, the text still shows', await blocked.evaluate(() => getComputedStyle(document.querySelector('h1')).opacity === '1'));
  await blocked.close();

  // ── phone
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(URL); await phone.waitForTimeout(6500);
  const m = await phone.evaluate(() => ({
    // compare with the device width, not innerWidth: a phone zooms out to fit overflow, and innerWidth grows with it
    sideways: document.documentElement.scrollWidth - 390,
    hero: document.querySelector('.reel--hero').offsetHeight / innerHeight,
    navAtBottom: document.querySelector('.nav').getBoundingClientRect().bottom > innerHeight - 80,
  }));
  check('phone: no sideways scrolling', m.sideways === 0, `${m.sideways}px too wide`);
  check('phone: hero is a short scroll (was once 5.5 screens)', m.hero < 1.6, m.hero.toFixed(2));
  check('phone: menu sits at the bottom (a leftover transform once trapped it at the top)', m.navAtBottom);
  await scrollToReel(phone, 'about', 0.6); await phone.waitForTimeout(1800);
  const pBefore = await phone.evaluate(() => document.querySelector('[data-reel="about"] .reel__cap').textContent);
  await phone.tap('[data-reel="about"] .print >> nth=0'); await phone.waitForTimeout(1800);
  const p = await phone.evaluate(() => ({ cap: document.querySelector('[data-reel="about"] .reel__cap').textContent, shifted: [...document.querySelectorAll('.reel__stage')].some((s) => s.scrollLeft || s.scrollTop) }));
  check('phone: tapping a print opens it', p.cap !== pBefore);
  check('phone: tapping a print does not shove the scene sideways', !p.shifted);
  await phone.close();

  // ── the published copy holds the website and nothing else
  if (SITE) {
    const probe = await browser.newPage();
    await probe.goto(URL);
    const exposed = await probe.evaluate(async (paths) => {
      const found = [];
      for (const p of paths) if ((await fetch(p, { method: 'HEAD' })).ok) found.push(p);
      return found;
    }, ['source/dusk-iv-turnout.jpg', 'tests/smoke.mjs', 'tools/rephoto.py', 'README.md', 'package.json', 'plates.json', 'assets/plates/manifest.json']);
    check('published site serves no source files, tools, tests or notes', !exposed.length, exposed.join(', '));
    await probe.close();
  }
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

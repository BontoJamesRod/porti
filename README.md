# A Day in the Painting

A portfolio told as one day. Scrolling moves the hour from first light to night: About at dawn, Work in the afternoon, Experience at dusk, Contact at night.

Each section is a stack of pictures on pictures. A photographed plate sits at the back, loose prints and paper cut-outs lie on top, and motes of light drift through. The site opens in a darkroom while the first plates load, then the first plate develops and the whole day runs past in two seconds.

## What you can do

- **Scroll** to move the hour. Each cut flashes like a camera, and each new hour sweeps a light leak across the page.
- **Hover a print** and it tilts toward you and catches the light, while its neighbours make room.
- **Drag a print** and it swings with your hand, shoves the others aside, and can be thrown. It always stays on the table.
- **Click a print** (or focus it and press Enter) and it opens into the scene. The scene you left drops back onto the table as the print.
- **Sound** is off until you turn it on in the top bar, or press `m`. Every sound is synthesised in the browser, so there are no audio files: paper rustles, a shutter on each cut, a whoosh and chime when a print opens, a clock bell when the hour turns, and a quiet bed for each time of day (birds at dawn, breeze in the afternoon, wind at dusk, crickets at night). The choice is remembered for the next visit.
- **Motion** has two modes, switched in the top bar and remembered: full, and calm (pictures cross-fade, prints fade in, nothing flies, flashes or drifts).

## Run it

```bash
npm run dev
```

Then open http://localhost:5173. `npm run dev` uses a tiny built-in Node server (`tools/serve.mjs`), so it works the same on Windows, macOS and Linux with no Python needed. It is a static site with no build step, so any static host works.

## Test it

```bash
npm test
```

Runs 26 browser checks in about a minute: every page loads cleanly and passes an accessibility audit, the first screen stays under 2 MB, prints can be clicked, calm mode and its switch work, the page still shows if the script fails, and the phone layout holds. Each check names the bug it guards against. The first time on a new computer, run `npm install` and `npx playwright install chromium`.

## Loading

The first screen downloads about 1.7 MB (it was 4.5 MB). Only the hero's pictures load up front. Each later section starts loading its small plates a screen or two before you reach it, after the intro has finished, and swaps in the full-size plates only while it is on screen. On a slow connection, scrolling straight through never lands on an empty frame.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | Page structure and all copy |
| `css/style.css` | Layout, type, layers |
| `js/main.js` | Scenes (`SCENES` at the top), scroll, interactions, motes, clock |
| `js/sound.js` | All sound effects and ambience, made with the Web Audio API |
| `js/plates.js` | Generated list of plates and cut-outs |
| `plates.json` | Every image used, with captions and crops |
| `tools/rephoto.py` | Turns source images into plates, prints and cut-outs |
| `tools/vendor.mjs` | Copies libraries and fonts from `node_modules` into `vendor/` |
| `tools/serve.mjs` | The local server behind `npm run dev` and the tests |
| `tests/smoke.mjs` | The browser checks behind `npm test` |
| `assets/og.jpg` | The preview image shown when the link is shared |
| `source/` | Original images |
| `assets/plates/` | Generated images |
| `vendor/` | GSAP (ScrollTrigger, SplitText, Draggable, Inertia, ScrambleText, CustomEase), Lenis and fonts, copied from npm |

## Adding your own images

1. Put the image in `source/`.
2. Add an entry to `plates.json`.
3. Run `npm run plates` (needs Python 3 with Pillow and numpy).
4. Use its id in a scene in `js/main.js`.

To refresh the libraries in `vendor/`, run `npm install` and then `npm run vendor`.

## Motion on other computers

Many PCs tell websites to reduce motion without their owner knowing: Windows with "Animation effects" off (Settings → Accessibility → Visual effects) or "Adjust for best performance", Remote Desktop sessions, iPhones with Reduce Motion. On those, the site opens in **calm** mode instead of freezing: pictures cross-fade, prints fade in, and nothing flies, flashes, drifts or loops. A one-time note offers **Turn on full motion**, and the Motion switch in the top bar changes it any time. The choice is saved and the page reloads at the same spot without replaying the intro.

Two more safety measures:

- **Slow computers.** If frames stay under about 22 per second for a few seconds, the site drops its costliest effects once (motes, moving grain, print tilt, blurred text reveals) instead of stuttering. Add `?lite` to the address to see that mode.
- **Safety net.** If the page script is blocked or fails, every word and picture still shows.

## Accessibility

Calm mode is what people who get motion sick rely on, so it is the default wherever the computer asks for it. Prints are buttons, so they open with the keyboard too, and only prints on screen are in the tab order. Text that animates in is never hidden from screen readers, and muted text meets 4.5:1 contrast at every hour, on the case studies and the recruiter page too.

## Placeholders to replace

The name, bio, projects, roles, email and profile links are placeholders. Project and profile links are `href="#"` until you add real ones; they do nothing when clicked.

## Credits

All archive images are public domain, from the open-access collections of the Metropolitan Museum of Art and the Art Institute of Chicago. Each one is credited in `plates.json` and in the site footer.

Mayon plate: Mayon Radar Watch, imagery EOxCloudless 2024 by EOX (CC BY-NC-SA 4.0). It is not public domain; keep this credit wherever it appears.

Type is Newsreader and IBM Plex Mono. Motion uses GSAP and Lenis.

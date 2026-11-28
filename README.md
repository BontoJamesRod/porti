# A Day in the Painting

A portfolio told as one day. Scrolling moves the hour from first light to night: About at dawn, Work in the afternoon, Experience at dusk, Contact at night.

Each section is a stack of pictures on pictures. A photographed plate sits at the back, loose prints and paper cut-outs lie on top, and motes of light drift through. Scroll cuts the back plate and deals the prints. Hover a print and its neighbours make room, drag it and it shoves them aside, click it and it opens into the scene while the old scene becomes the print.

## Run it

```bash
npm run dev
```

Then open http://localhost:5173. It is a static site with no build step, so any static host works.

## Structure

| Path | What it is |
| --- | --- |
| `index.html` | Page structure and all copy |
| `css/style.css` | Layout, type, layers |
| `js/main.js` | Scenes (`SCENES` at the top), scroll, interactions, motes, clock |
| `js/plates.js` | Generated list of plates and cut-outs |
| `plates.json` | Every image used, with captions and crops |
| `tools/rephoto.py` | Turns source images into plates, prints and cut-outs |
| `source/` | Original images |
| `assets/plates/` | Generated images |
| `vendor/` | GSAP, ScrollTrigger, SplitText, Lenis and fonts, copied from npm |

## Adding your own images

1. Put the image in `source/`.
2. Add an entry to `plates.json`.
3. Run `npm run plates` (needs Python 3 with Pillow and numpy).
4. Use its id in a scene in `js/main.js`.

To refresh the libraries in `vendor/`, run `npm install` and then `npm run vendor`.

## Accessibility

With reduced motion turned on, smooth scrolling, cursor movement, motes, cuts and text reveals are off. The hour still changes with scroll. Prints are buttons, so they open with the keyboard too.

## Credits

All archive images are public domain, from the open-access collections of the Metropolitan Museum of Art and the Art Institute of Chicago. Each one is credited in `plates.json` and in the site footer.

Mayon plate: Mayon Radar Watch, imagery EOxCloudless 2024 by EOX (CC BY-NC-SA 4.0). It is not public domain; keep this credit wherever it appears.

Type is Newsreader and IBM Plex Mono. Motion uses GSAP and Lenis.

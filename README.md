# E-Summit ’27 website

The website of E-Summit ’27, BIT Mesra. Theme: The Economy of Ideas. 5 to 7 March 2027.

Live now: https://esummit27-bitmesra.vercel.app

It is a static site. There is no server, no database and there are no secret keys. The registration form writes an email to team.edc@bitmesra.ac.in, which the visitor sends.

## Put it on our own domain with Vercel

1. Fork this repository to your GitHub account.
2. In Vercel, choose **Add New > Project** and import the fork. The build settings are already in `vercel.json`, so leave them as they are.
3. Under **Environment Variables** add `SITE_URL` with the official address, for example `https://your-domain.com`. Google and link previews use it. Without it they are sent to the vercel.app address.
4. Press **Deploy**.
5. Open **Settings > Domains**, add the domain, and set the DNS records Vercel shows you.

If you add or change `SITE_URL` later, deploy again so that it takes effect.

### On any other host

Run the build (below) with `SITE_URL` set, then upload everything inside `dist/`. Two things need setting up on the host: addresses without `.html` (`/capital-eleven` should open `capital-eleven.html`), and `404.html` as the page for missing addresses.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.11 or newer.

```bash
npm ci
npm run build
npm run serve
```

Then open http://localhost:5180. Run `npm run build` again after a change.

To build for the official domain:

```bash
# macOS, Linux
SITE_URL=https://your-domain.com npm run build
```

```powershell
# Windows PowerShell
$env:SITE_URL = "https://your-domain.com"; npm run build
```

## Where to change things

| To change | Open |
| --- | --- |
| Events, timetable, halls, past partners | `src/js/data.js` |
| Words on the page, questions and answers | `src/index.html` |
| Email, Instagram, LinkedIn, website address | `tools/partials.mjs` (top of the file) |
| Colours, type, layout | `src/css/site.css`, `src/css/ux.css` |
| Page title and description for Google | first lines of `src/index.html` |

Search data, the sitemap, `robots.txt` and `llms.txt` are made from the same files during the build, so they never need editing by hand.

## What is in here

| Folder | What it holds |
| --- | --- |
| `src/` | The page, styles, scripts, films, photos and fonts |
| `src/js/gl/` | The 3D scenes, drawn with WebGL2 |
| `tools/` | The build, and the scripts that made the films, 3D shapes, map and share pictures |
| `assets-src/`, `brand/` | Originals those scripts work from |
| `dist/` | The finished site, made by the build. Not in the repository |

Add `?still` to the address to see the page without motion, and `?debug` to get test controls in the browser console.

## Credits

- Photographs: Photographic Society, BIT Mesra
- Map data: [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL)
- Type: Stack Sans Notch and Stack Sans Text (SIL Open Font License)
- Smooth scrolling: [Lenis](https://github.com/darkroomengineering/lenis)

Partner names and logos belong to their owners.

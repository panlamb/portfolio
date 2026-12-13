# Portfolio site · panlamb.github.io/portfolio

Plain static HTML on GitHub Pages. No build step. `main` = live. Branch + draft PR for every change; Panos merges.

## Structure (as of the 12 Dec 2026 refresh, PRs #16–#20, #22–#26)
- `index.html`: hero (showreel only), Works grid `#work`, Lab `#lab`, Clients `#clients`, About `#info`, Contact. JSON-LD (Person, WebSite, VideoObjects) in the head.
- `site.js`: player, filters (FLIP), scroll/hover motion, in-view playback, GoatCounter events. `lab.js`: Lab enlarge + carousel.
- `style.css` (main), `case/barcelona/`, `case/equal/` (each `index.html` + `interactive.js`), `tools/`, `404.html`, `sitemap.xml`.
- `my_materials/videos/` masters · `videos/web/` 720p loops · `videos/player/` lighter player copies (some pieces only) · `posters/` · `case/` · `lab/` (+ `lab/large/`).
- `.github/workflows/lighthouse.yml` + `lighthouserc.json`: Lighthouse on every PR (index, both case studies, tools). SEO < 90 fails.
- Old design handoff, never follow, never rebuild from it: README.md, PROMPT.md, CONTENT.md, DEPLOY.md, app.jsx, tweaks-panel.jsx, src/, astro.config.mjs, package.json, thumbnails.css, Showreel.html. `_config.yml` keeps them off the site. In `my_materials/README.md` only the "Web versions" section is current.

## Adding a video (only when Panos names it)
1. Master in `my_materials/videos/` as `N_Name.mp4`: H.264, faststart, never HEVC.
2. Web copy + poster: ffmpeg commands in `my_materials/README.md` → "Web versions". Spaces become `_`.
3. If the master is heavy, a lighter copy in `videos/player/` and point the card's `href` there.
4. Grid card in `index.html`: copy an existing `<li class="project">`. `data-cat` from `explainer brand ai personal`; video tag with `preload="none"`, `data-poster="…"`, `data-src="my_materials/videos/web/…"` (data-poster, not poster); runtime, caption, title, tags, AI/Personal disc.
5. Renumber `SW—NN` in order; update filter counts (`<sup>`) and the "Twelve pieces" lede.
6. Player list and play/half/complete events build themselves from `a[data-play]`. Add a `data-goatcounter-click` only for new links (case study etc.).
7. JSON-LD: one `VideoObject` (name, description, poster URL, contentUrl, uploadDate = date added, ISO duration).
8. New page (case study) → `sitemap.xml` + its own VideoObject + Lighthouse URL in `lighthouserc.json`.
9. Client with a video → `clients-list` cell with `data-open` + `data-preview`.
10. The end credit is part of the video itself (video-tests rules); the site adds none. Copy/numbers come only from the piece's approved POST.md.
11. PR lists every item touched.

## Do not touch
- The refresh: player, scroll/hover motion, filters, case studies + view transitions, Lab, GoatCounter (cookie-free), JSON-LD, sitemap, 404, reduced-motion handling, mobile fixes (no horizontal scroll 320–390 px), lazy loading (`preload="none"`, posters near screen).
- Approved copy: ticker, hero, About, case studies, meta/OG. No rewrites unasked.
- Never add or suggest pieces on your own. Public repo: nothing private from panlamb/video-tests, only files Panos names.
- `googled6bed6d12a21aeef.html`: Google Search Console verification. Never delete, rename or exclude it in `_config.yml`.
- `tools/`: its own colours and links stay as they are, unless Panos asks. New tool releases only when Panos asks.
- No prompts or AI model names on the public site. AI use is disclosed in words only (as in the Lab).
- GoatCounter: keep existing slugs/event names unchanged, so the stats keep counting.

## Every PR
1440 + 390 px (no overflow, no console errors), reduced motion, Lighthouse CI passes with no score drop, desktop + mobile screenshots. One subject per PR.

# Kemsor — Home Desktop reference

A standalone homepage implementation of the supplied `Home_Desktop.png` design.
The black, cream and gold sections, serif typography, layouts and copy follow the
reference. Placeholder media panels use existing project footage and WebP stills.
Media is illustrative and is not represented as verified Kemsor production credits.

Run from this folder with `npm run dev`, then open http://127.0.0.1:3011.
The tiny local server uses the workspace's existing Express dependency. The page
itself is plain HTML/CSS/JS with no build step or runtime dependency. Deploy the
folder's HTML, CSS, JS and assets to any static host if needed.

Only the homepage is built. Section navigation stays on this page. Links to other
pages point to the existing local Kemsor site at http://127.0.0.1:3007; replace that
origin in index.html and app.js for another environment. No CMS or form endpoint
was added. Existing website and backend files are unchanged by this design task.

Includes a five-film hero with pause/next controls, four hover-preview showreel
cards, accessible video dialog, six keyboard-operated service tabs, work cards,
script/partner links, and a mobile menu. Videos are muted inline until explicitly
opened in the player. Below-fold footage loads on visibility or interaction;
background playback pauses offscreen and when the tab is hidden. Reduced-motion
preferences disable automatic playback and animated transitions. Poster images
remain visible if autoplay is blocked.

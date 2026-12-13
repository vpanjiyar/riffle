# Riffle

Book recommendations from what you actually loved. Import a StoryGraph or Goodreads export, and Riffle works out the
themes behind the books you rate above your own average, then deals unread books as swipe cards that show which
themes drove each pick. Nothing already on your shelves is ever suggested.

Personal tool for now: everything runs in the browser and is saved in its localStorage. The only network calls are
Open Library lookups (book subjects, candidate books, covers). Award data (Hugo, Nebula, Lambda, Booker, ...) comes
from Wikidata and ships as `public/data/awards.json`.

## Run it

Needs Node 20.19+ or 22.12+.

```sh
npm install
npm run dev        # opens http://localhost:5173
```

The first import takes about two minutes while Riffle matches your books on Open Library and fetches candidates;
after that it's cached in the browser.

## Pages

- **For you**: the swipe deck. Right (or →) = want to read, left (or ←) = not for me, Z = undo. Theme chips at the
  top narrow the deck to a niche; "Mix for you" blends your best niches. Swipes feed back into your themes.
- **Your themes**: every theme found in your reading with book count, average rating and examples. Boost a theme to
  see more of it, mute it to hide books that carry it.
- **Want to read**: what you swiped right on (and what you passed on), with undo.
- **Library**: import stats, re-import a newer export, remove your data.

## Code

| Path | Role |
|---|---|
| `src/core/normalize.js`, `csv.js` | StoryGraph / Goodreads CSV to one entry per work (from phase 0). |
| `src/core/themes.js` | Open Library subjects and award categories to ~35 readable themes (from phase 0). |
| `src/core/openlibrary.js` | Rate-limited Open Library lookups from the browser. |
| `src/core/engine.js` | Theme profile, candidate pool, shelf exclusion, scoring with boost/mute, deck ordering, reasons. |
| `src/App.jsx` | State (localStorage), background sync, pages. |
| `phase0/` | The original Node prototype scripts and findings. |

`npm test` runs the engine tests. To also check a real export (kept outside the repo):
`RIFFLE_DATA=path/to/phase0/data RIFFLE_CSV=path/to/export.csv npm test`.

# Phase 0: import + theme-tagging prototype

Throwaway Node scripts (no dependencies, Node 22+) that answer two questions before building the app:

1. Does a StoryGraph CSV export parse cleanly into a normalized library?
2. Are free metadata tags good enough to infer a reader's themes and drive niche recommendations?

Personal data and API caches are written to `phase0/data/`, which is git-ignored.

## Run

```sh
node phase0/import.mjs path/to/storygraph_export.csv   # -> data/library.json, prints parse stats
NODE_USE_ENV_PROXY=1 node phase0/enrich.mjs            # Open Library subjects per work (cached)
NODE_USE_ENV_PROXY=1 node phase0/awards.mjs            # Wikidata award winners/finalists (~5k works)
NODE_USE_ENV_PROXY=1 node phase0/recommend.mjs         # theme profile + ranked unread recs -> data/results.json
node phase0/report.mjs                                 # results page -> data/report.html (open in a browser)
```

`NODE_USE_ENV_PROXY=1` is only needed behind an HTTPS proxy.

## What each piece does

| File | Role |
|---|---|
| `lib/csv.mjs` | RFC 4180 CSV parser (quoted fields, embedded newlines, BOM). |
| `lib/normalize.mjs` | Row -> entry -> **work**. Status mapping (read / to-read / reading / dnf / paused / shelved), quarter-star ratings, ISBN-10 -> 13, Kindle ASINs, missing IDs, curly-quote and accent folding, `Vol. N` volumes collapsed into one work, native-script author aliases. |
| `lib/openlibrary.mjs` | Work lookup by ISBN, then title + author, with a sanity check on title/surname. |
| `awards.mjs` | Wikidata SPARQL for 19 prizes (Hugo, Nebula, Locus, Clarke, Lambda incl. categories, Stonewall, Otherwise, Booker, Pulitzer, ...). Keep queries plain: the label service, UNIONs and property paths time out on the public endpoint. |
| `lib/themes.mjs` | ~30 human-readable themes, mapped from Open Library subjects and award categories by regex. Generic tags ("Fiction") are ignored; loose "setting" themes count half. |
| `recommend.mjs` | Profile: each theme gets *liking* (ratings centred on the reader's own mean, DNF = -1, shrunk) plus *presence* (share of reading). Candidates come from Open Library subject searches for the reader's top themes; scored on their 4 strongest theme matches x rarity. Anything on any shelf (by OL work, title + author, or title prefix for series/omnibus editions) is excluded, and a leak check asserts it. |

## Findings on the data sources (Dec 2026)

- **StoryGraph CSV parses cleanly.** Quirks handled: empty status for owned-but-unshelved books, `Dates Read` ranges, 12 books with no ID and 3 with Kindle ASINs, inconsistent apostrophes splitting one series, contributor fields that list translators for books that are not translations (so "translated" can't be trusted from the export), and two-story bundles as one row. Moods/pace columns exist but are only filled for books the user reviewed on StoryGraph.
- **Open Library** matched 94% of finished/DNF books (most by ISBN), but about 30% had zero or under five subjects. Coverage is good for older and award-winning books and poor for 2023+ releases and translated web novels.
- **Subjects are noisy and multilingual** (e.g. "Romans, nouvelles", reading-level tags, NYT list codes) and rarely describe the lead character. "LGBTQ" is common; *who* is queer (gay vs lesbian lead vs side character) usually isn't. Regex mapping tagged a gay/MLM lead on about half of the books that have one, and mis-tagged at least one book with lesbian leads as MLM.
- **Hard SF is effectively untaggable** from subjects: almost no book carries a "hard science fiction" subject, so "hard SF + MLM lead" returns one (wrong) result.
- **Wikidata awards** are reliable and cheap (19 prizes -> 5,276 works incl. Lambda categories like "Gay Fiction"), and make good candidates and explanations ("Lambda finalist").
- **Google Books** keyless quota was exhausted on the shared egress IP (429 with limit 0); it needs its own API key if used.

Conclusion and proposed next step are in the PR description.

# Think Smart

A backend-free reading library for exploring short passages and ideas.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build`, `npx tsc --noEmit`, and `npm run lint` to check the app.

The starter library includes six curated passages from three works: Epictetus's
*The Enchiridion* (translated by George Long), Henry David Thoreau's *Walden*,
and James Allen's *As a Man Thinketh*. It also includes 50 classics on strategy,
philosophy, and society, including *The Art of War*. Choose a section to read
its passages in the app, or open the full text at Standard Ebooks. *The 48 Laws
of Power* links to an Open Library record only, not its copyrighted text.

The 50 classics are fetched on demand from Standard Ebooks' public GitHub
repositories, so reading them requires an internet connection and discloses
the requested book and section to GitHub. They are not embedded or saved by
the app. Copyright status varies by country and edition; check the rights and
source terms before using or redistributing any text.

## Adding passages

Edit `scripts/book-passages.mjs` to add reviewed excerpts with a unique ID,
book and author, translator if applicable, location, source URL, and rights
information. Keep quoted text separate from your own summary and takeaway.
Then run:

```sh
node scripts/build-catalog.mjs --offline
```

Edit `scripts/reading-list.mjs` to add or change external book listings. These
are source links; their passages are fetched on demand rather than bundled.

This generates static JSON under `public/data/`; no database or backend is
needed. The builder retains previously generated entries, so editing or removing
a source entry does not remove a previously generated item from the catalog.
Run without `--offline` to also look up Wikipedia and Open Library material;
those searches use the internet and Open Library results are book records, not
full book texts. Review sources and licenses before importing any material.

The app does not save reading activity, notes, or preferences. Data saved by
older versions is not accessed or deleted; remove it through your browser's
site-data settings if desired. Live search and full-book links require internet
access; the app is not currently an offline-installable app.

# Think Smart

A personal idea library for exploring concepts and turning them into small actions.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Run `npm run build`, `npx tsc --noEmit`, and `npm run lint` to check the app.

The bundled starter catalog contains 36 editorial cards, including 24 actions and skills. It does not yet meet the 1,200-item catalog or 300-action targets. The local catalog is stored in `public/data/`. Run `node scripts/build-catalog.mjs` to rebuild it; fetching additional material requires access to Wikipedia and Open Library. Live search also requires an internet connection. Stashes, notes, progress, and custom cards are stored in the browser's local storage.

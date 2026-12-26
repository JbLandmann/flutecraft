# FluteCraft

A web application for calculating precise hole positions when crafting traditional wind instruments, specifically focused on wood flutes. The tool bridges ancient musical traditions with modern acoustic physics, helping makers achieve accurate tuning without expensive measurement equipment.

## Features

- **Guided path** for a first flute: measure the tube, play its note, drill hole by hole, with an explanation at each step
- **Workshop** for experienced makers: every measurement and every hole on one page
- **Measurement feedback**: each note played corrects the position of the next holes
- **Built-in tuner** through the microphone, and a reference tone limited in volume, length and pitch
- **No server**: flutes stay in the browser, and a link can carry a whole flute sheet
- **Bilingual**: French and English

The calculation lives in `src/utils/acoustics.js` and is tested against 14 measured flutes.

## Technology Stack

- React 19.2.0
- Vite 7.2.4
- React Router 7.1.1
- react-i18next 15.4.0

## Development

```bash
npm install
npm run dev     # run the site locally
npm run check   # lint, tests and build: the one command to run before pushing
```

Tests live next to the code they cover, as `*.test.js`, and `npm run check` runs all of them. GitHub runs the same command on every pull request and on every push to `dev` or `main`.

GitHub also runs `npm run test:browsers`: the whole path from tube to sheet, in the engines of Chrome, Firefox and Safari, at computer and phone sizes, with a simulated flute and microphone (`e2e/`). There is no need to run it by hand. It does not replace a try on a real phone.

### Branches

- `main`: the stable version, the one to deploy.
- `dev`: the version in progress. Work happens on short-lived branches, merged into `dev` through a pull request.
- `gh-pages`: the built site, written by `npm run deploy`. Never edit it by hand.

When `dev` is ready, it is merged into `main`. Merging does not update the live site: run `npm run deploy` from `main` for that.

## License

MIT License - see [LICENSE](LICENSE) file for details

Copyright (c) 2026 Jean-Baptiste Landmann

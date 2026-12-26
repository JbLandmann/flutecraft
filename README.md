# FluteCraft

A web application for calculating precise hole positions when crafting traditional wind instruments, specifically focused on wood flutes. The tool bridges ancient musical traditions with modern acoustic physics, helping makers achieve accurate tuning without expensive measurement equipment.

## Features

- **1 Calculation Method**:
  - Acoustical Physics Method (with measurement feedback)

- **Bilingual Support**: French and English
- **Real-time Calculations**: Instant feedback as you adjust parameters
- **Measurement Workflow**: Iterative refinement with actual measurements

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

### Branches

- `main`: the stable version, the one to deploy.
- `dev`: the version in progress. Work happens on short-lived branches, merged into `dev` through a pull request.
- `gh-pages`: the built site, written by `npm run deploy`. Never edit it by hand.

When `dev` is ready, it is merged into `main`. Merging does not update the live site: run `npm run deploy` from `main` for that.

## License

MIT License - see [LICENSE](LICENSE) file for details

Copyright (c) 2026 Jean-Baptiste Landmann

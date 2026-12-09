# Bonjour Commerce

French for Business is a 30-day beginner-to-intermediate course for approaching shopkeepers, demonstrating Google review cards, discussing an offer, and following up. Prices and services in the course are practice examples.

This development branch starts with a working Day 1. See [the development plan](DEVELOPMENT_PLAN.md) for milestones.

## Run or validate

Install Node.js 22 or newer and npm. Run `npm install` and `npm run dev`, then open `http://localhost:3000`. Use `npm run lint`, `npm run typecheck`, and `npm run build` to validate the application. After building, install Playwright Chromium with `npx playwright install chromium` and run `npm test` with Python 3 available.

## Deploy

The repository uses GitHub Actions as its Pages publishing source. Push to `main` to run validation and publish the static Next.js export. The workflow supplies the repository path as `NEXT_PUBLIC_BASE_PATH`. For a static host serving at the domain root, leave that environment variable unset and publish the generated `out/` directory.

Progress and flashcards are saved in the current browser. Pronunciation uses Web Speech voices installed on the learner’s device.

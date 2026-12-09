# Bonjour Commerce

[Open the course](https://manojmj10.github.io/bonjour-commerce/)

A 30-day beginner-to-intermediate French for Business course for approaching shopkeepers, demonstrating Google review cards, discussing an offer, and following up. Each lesson has bilingual expressions, grammar, a sales dialogue, role-play, and an interactive quiz. Weekly and final assessments also revisit earlier material. The prices and services in the course are practice examples.

The course offers searchable Vocabulary, Sentences, and Phrases tabs, plus Situations and Flashcards. Highlight French text or use an expression’s bookmark button to listen and save it. The Libraries support topics, learning status, and search. Flashcards have four review ratings and a spaced review schedule. The dashboard includes weekly progress, a 30-day calendar, and exam results. Each expression has normal and slow playback. The study dialog presents a generated IPA reference and can record and replay the learner’s speech on supported devices. Recordings are transient and stay in the open dialog. The app prefers a French (France) voice available through the browser’s Web Speech API. Audio settings let you choose an installed French voice. Progress, quiz best scores, and the deck stay in the current browser and carry over from the previous release on the same origin.

## Install and run

Use Node.js 22 or newer and npm. Clone the GitHub repository, enter the checkout, and run:

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. No API keys or paid services are required.

## Validate

Run these commands from the checkout. Playwright also needs Python 3 to serve the static export during tests.

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm test
```

GitHub Actions runs the checks on the validation branch, pull requests, and deployments. The browser suite tests all 30 lessons, the mobile drawer, both speech speeds through the Web Speech interface, synthetic microphone capture, flashcards, quizzes, revision exports, and existing browser data.

## Deploy to GitHub Pages

In the repository’s **Settings → Pages**, choose **GitHub Actions** as the source. Push to `main` or run **Validate and publish French course** from **Actions**. The workflow builds and tests the static Next.js export before publishing it. It derives `NEXT_PUBLIC_BASE_PATH` from the repository name for project Pages. For a static host serving at the domain root, leave that variable unset, run `npm run build`, and publish `out/`. For a custom Pages domain or an account-level Pages repository served at the domain root, set the workflow’s base path to an empty string and adjust the preview copy step to serve `out/` directly.

## Architecture

- `content/week-*.json` holds the curriculum. `content/pronunciation.json` is a generated IPA guide. If you edit French study text, run `node scripts/generate-ipa.mjs` with eSpeak NG installed to regenerate the guide. `lib/course.ts` defines the typed lesson model and indexes expressions for search and study.
- `components/dashboard.tsx` owns navigation and learning state. `components/activities.tsx` renders quizzes, libraries, dialogues, and flashcards. `components/study.tsx` provides selection, audio controls, and the flashcard editor.
- `lib/progress.ts` defines the progress store and the browser implementation. A future Supabase integration can sync the same data model after authentication while retaining the browser store for offline use.
- `lib/speech.ts` defines the speech provider used by the dashboard. An Azure Speech provider can implement that interface using a server-side audio or token endpoint.
- The typed lesson and dialogue model defines the input for future OpenAI practice features. Add those features behind a separate server endpoint with private credentials. This release offers browser-based scripted role-play and answer-key scoring. Automatic pronunciation assessment and real-time AI tutoring require a separate service. Product training uses a schematic review card. Study reminders run while the site is open.

[Development plan](DEVELOPMENT_PLAN.md) · [Google review link and QR guidance](https://support.google.com/business/answer/16816815?hl=en)

# Duelist Academy

Train. Adapt. Master. A working mobile-first React + Vite + Bootstrap 6 frontend, written entirely in JavaScript and JSX. Intended domain: **duelistacademy.com**. Nothing has been deployed or connected to that domain.

## Run locally

Run these commands from `web/`, or use `npm --prefix web` from the repository root.

Requires Node 22.12+ and npm (verified here with Node 24.19.0).

```sh
npm ci
npm run dev
```

Open the URL Vite prints, normally http://127.0.0.1:5173. If your npm cache is not writable, use `npm ci --cache /private/tmp/duelist-npm-cache`.

```sh
npm run build
npm run preview
npm test
npm run test:e2e
```

The browser checks currently use installed Google Chrome at the macOS path in `playwright.config.js`. For another environment, remove `executablePath` and install Playwright Chromium with `npx playwright install chromium`. The Playwright runner starts its own Vite server at port 4173. Do not run the Vite preview on that port at the same time.

## Working vertical slice

- Responsive sidebar/mobile navigation with URL hash routes and browser back/forward support.
- Overview driven by actual local lesson and assessment records, with no fabricated performance statistics.
- Three Lunalight lessons with learning objectives, worked examples, common mistakes, optional quick checks, completion tracking and topic-specific practice.
- Six-question full assessment and two-question focused assessments with answer locking, choice-specific feedback, calculated scores and lesson-specific review plans.
- Dashboard and profile recommendations based on the latest answer to each question; focused retries update only the concepts they assess.
- Deep links such as `#academy/cost` and `#training/cost`, including reload and browser history support.
- Five-card database-backed sample library with an explicitly labeled bundled fallback with name search, type filter, empty state and card details.
- Editable demo profile, assessment history, and confirmed local reset.
- Versioned localStorage persistence, corrupt-data recovery and a session-only warning if storage is blocked.
- Keyboard-accessible controls, skip link, semantic forms, focus management and reduced-motion styling.

## Files

- `src/App.jsx`: application shell, overview, Profile and hash routing.
- `src/CardLibrary.jsx`: database-backed card search, API timeout/retry and explicit bundled fallback.
- `src/Learning.jsx`: guest Academy/Training and shared learning recommendations.
- `src/ServerLearning.jsx`: account Academy, server-graded quick checks, saved lesson completion, and resumable assessments.
- `src/server-progress.js`: owner-checked account progress loading and refresh without guest fallback.
- `src/ui.jsx`: shared Bootstrap button, progress and page-title components.
- `src/theme.css`: Bootstrap 6 CSS variables for system-aware light/dark palettes and system-default typography.
- `src/styles.css`: responsive light/dark design system; system-default typography; custom typographic d/a identity.
- `src/data.js`: explicitly limited educational sample curriculum, assessment and card summaries.
- `src/progress.js`: persistence, validation, lesson completion and assessment scoring.
- `tests/`: twenty automated logic and rendered interaction tests.
- `e2e/app.spec.js`: desktop, tablet and mobile real-browser vertical-slice checks.
- `screenshots/`: captured desktop/mobile overview, result and card-library views.
- `../api/README.md`: proposed FastAPI/PostgreSQL boundary and next implementation steps.

## Content and limits

This app now includes account registration/login and database-backed account profiles. Signed-in lessons and training results now persist to the account. It does not provide a live card feed, administration or a duel engine. FastAPI now serves PostgreSQL-backed sample content in `../api/`; the card library consumes the card API. Signed-in Academy/Training use the versioned content, grading and account-progress API; guests keep the bundled local learning flow. Alex Morgan is a placeholder display name, not an authenticated identity. Local progress is device/browser-specific; assessment history is capped at the latest 50 sessions. Assessments are repeatable learning exercises, not validated competitive mastery measurements.

The five card records are original educational summaries, not complete rules text. Lunalight examples were checked against card text surfaced by the official [Yu-Gi-Oh! database](https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=en), including [this Lunalight list with card text](https://www.db.yugioh-card.com/yugiohdb/member_deck.action?cgid=73d889fbc17e48dc3ee7121b05736ca6&dno=85&request_locale=en). Check exact text and rulings before real play. No banlist, format legality, matchup or optimal combo claims are made. No official card artwork or brand assets are included. This is an independent project and is not affiliated with Konami.

## Next slice

Add explicit guest-history import, account recovery and reviewed curriculum publishing. Signed-in lessons/assessments already use server-backed progress and grading. Add trusted card synchronization and format-specific rules metadata before expanding the curriculum or accepting public accounts.

## Verified delivery

- `npm run build`: passed, production files generated in `dist/`.
- `npm test`: 20 tests passed across persistence/scoring and rendered interaction coverage.
- `npm run test:e2e`: 10 Chrome tests passed with the live API enabled: learning flows at 1440×1100, 768×1024 and 390×844, plus registration/profile/logout/login and browser-session isolation checks, a live database-backed card-library outage/retry check, appearance checks at mobile/desktop widths and a missed-answer → exact lesson → focused retry flow, covering lesson completion, correct-answer assessment progression, results, reload persistence, profile history, mobile navigation and card search. No page errors or horizontal overflow detected in the checked dashboard/library views.
- `npm audit --cache /private/tmp/duelist-npm-cache`: zero known vulnerabilities reported at delivery.

Browser screenshots are actual captures from the working application, not design mockups.


## Bootstrap 6 foundation

Bootstrap is pinned to `6.0.0-alpha.2` (a prerelease). `src/main.jsx` imports the framework CSS before the app theme and product-specific styling. The interface uses Bootstrap 6's mobile-first CSS grid (`grid`, `g-col-*`, responsive `md:`/`lg:` prefixes), cards, navigation, `btn-solid`/`btn-outline` button variants, theme utilities, form controls/radios, badges, alerts and progress bars. `src/theme.css` configures Bootstrap CSS variables; custom CSS handles the product identity and shell.

React owns navigation, menu state, assessment state and persistence. Bootstrap's imperative JavaScript plugins are unnecessary for these controls. Application source remains JavaScript/JSX only. Bootstrap 6 is in alpha; review its migration notes before changing the pinned version.

Appearance defaults to the operating system preference. The header selector offers System, Light and Dark, saved locally. System mode responds to OS appearance changes while the app is open. Both palettes use the native Windows/macOS system font stack.


## Learning records and curriculum

`src/data.js` owns the sample curriculum and the stable question IDs. Each attempt records its curriculum version, question IDs, answers and calculated score; denominators can be 6 for a full session or 2 for focused practice. Original three-question attempts retain their original denominator and are labeled legacy in history. The existing localStorage key is intentionally retained, and older records are normalized when loaded.

Recommendations use the latest answer to each question across the retained history. A successful focused retry can clear a review recommendation; a later wrong answer can reopen it. Unanswered questions are not counted as correct, and lesson completion is not treated as proof of understanding. Quick checks provide immediate feedback but do not add assessment sessions. For guests, leaving or reloading discards an unfinished session. Signed-in submitted answers are persisted and can be resumed; completing the session records its server-calculated result.

Educational explanations were checked against the [official Yellow Marten card text](https://www.db.yugioh-card.com/yugiohdb/card_search.action?cid=14187&ope=2&request_locale=en), the official card database, and Konami’s [PSCT activation guidance](https://www.yugioh-card.com/en/play/psct/psct-3/) and [cost guidance](https://www.yugioh-card.com/en/play/psct/psct-4/). The resource-planning exercise states its simplified Fusion requirement explicitly. Content remains a sample and has not had independent judge/editor review.

For combined frontend/backend development, use `python3 dev.py` from the repository root after the API setup. Vite forwards `/api` to the local API; signed-in learning screens use API persistence, while the guest experience stays bundled/local.


## Accounts and database ownership

The Account screen uses `/api/v1/auth/*` and `/api/v1/me` for registration, login, profile persistence and logout. Session tokens are kept in HttpOnly cookies; CSRF tokens are held in React state, not localStorage. Guest history stays separate in localStorage. Signed-in progress is loaded for the authenticated owner and never written into the guest record; account-switch responses are checked by owner ID. PostgreSQL is always the user's pre-existing development server configured in `api/.env`. `dev.py` controls only the frontend/API processes.


## Signed-in progress

Signed-in practice records one locked answer per submitted question, then finalizes a server-calculated score. Network retries reuse the session/request IDs; an unfinished session can be resumed from the same topic. The profile shows the latest 50 completed account sessions, current-version completion and skill evidence. Guest practice is not uploaded automatically, including when creating an account or signing in. Reset-local-progress controls are only shown in guest mode.

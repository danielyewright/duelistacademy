# Duelist Academy

Train. Adapt. Master. A working mobile-first React + Vite + Bootstrap 6 frontend, written entirely in JavaScript and JSX. Intended domain: **duelistacademy.com**. Nothing has been deployed or connected to that domain.

## Run locally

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
- Three Lunalight lessons, individual completion tracking and assessment handoff.
- Three-question Training Lab with answer locking, explanations, calculated scores, review and repeat sessions.
- Five-card local library with name search, type filter, empty state and card details.
- Editable demo profile, assessment history, and confirmed local reset.
- Versioned localStorage persistence, corrupt-data recovery and a session-only warning if storage is blocked.
- Keyboard-accessible controls, skip link, semantic forms, focus management and reduced-motion styling.

## Files

- `src/App.jsx`: application shell, overview, Academy, Training Lab, Card Library and Profile.
- `src/theme.css`: Bootstrap 6 CSS variables for system-aware light/dark palettes and system-default typography.
- `src/styles.css`: responsive light/dark design system; system-default typography; custom typographic d/a identity.
- `src/data.js`: explicitly limited educational sample curriculum, assessment and card summaries.
- `src/progress.js`: persistence, validation, lesson completion and assessment scoring.
- `tests/`: seven automated logic and rendered interaction tests.
- `e2e/app.spec.js`: desktop, tablet and mobile real-browser vertical-slice checks.
- `screenshots/`: captured desktop/mobile overview, result and card-library views.
- `docs/backend.md`: proposed FastAPI/PostgreSQL boundary and next implementation steps.

## Content and limits

This is a local demo, without authentication, cloud synchronization, a live card feed, administration, a duel engine or a backend. Alex Morgan is a placeholder display name, not an authenticated identity. Local progress is device/browser-specific; assessment history is capped at the latest 50 sessions. Assessments are repeatable learning exercises, not validated competitive mastery measurements.

The five card records are original educational summaries, not complete rules text. Lunalight examples were checked against card text surfaced by the official [Yu-Gi-Oh! database](https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=en), including [this Lunalight list with card text](https://www.db.yugioh-card.com/yugiohdb/member_deck.action?cgid=73d889fbc17e48dc3ee7121b05736ca6&dno=85&request_locale=en). Check exact text and rulings before real play. No banlist, format legality, matchup or optimal combo claims are made. No official card artwork or brand assets are included. This is an independent project and is not affiliated with Konami.

## Next slice

Add FastAPI/PostgreSQL persistence and authentication behind the existing learning journey, then migrate the sample curriculum into reviewed, versioned content. Add trusted card synchronization and format-specific rules metadata before expanding the curriculum or accepting public accounts.

## Verified delivery

- `npm run build`: passed, production files generated in `dist/`.
- `npm test`: 7 tests passed across persistence/scoring and rendered interaction coverage.
- `npm run test:e2e`: 5 Chrome tests passed: learning flows at 1440×1100, 768×1024 and 390×844, plus appearance preference checks at mobile and desktop widths, covering lesson completion, correct-answer assessment progression, results, reload persistence, profile history, mobile navigation and card search. No page errors or horizontal overflow detected in the checked dashboard/library views.
- `npm audit --cache /private/tmp/duelist-npm-cache`: zero known vulnerabilities reported at delivery.

Browser screenshots are actual captures from the working application, not design mockups.


## Bootstrap 6 foundation

Bootstrap is pinned to `6.0.0-alpha.2` (a prerelease). `src/main.jsx` imports the framework CSS before the app theme and product-specific styling. The interface uses Bootstrap 6's mobile-first CSS grid (`grid`, `g-col-*`, responsive `md:`/`lg:` prefixes), cards, navigation, `btn-solid`/`btn-outline` button variants, theme utilities, form controls/radios, badges, alerts and progress bars. `src/theme.css` configures Bootstrap CSS variables; custom CSS handles the product identity and shell.

React owns navigation, menu state, assessment state and persistence. Bootstrap's imperative JavaScript plugins are unnecessary for these controls. Application source remains JavaScript/JSX only. Bootstrap 6 is in alpha; review its migration notes before changing the pinned version.

Appearance defaults to the operating system preference. The header selector offers System, Light and Dark, saved locally. System mode responds to OS appearance changes while the app is open. Both palettes use the native Windows/macOS system font stack.

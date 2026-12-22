# Snooze Criminal — BUILD LOG

| Time (IST) | Feature | What changed | How it was tested | Result | Commit |
|---|---|---|---|---|---|
| 2026-12-22 15:19 IST | Section 1: Project setup | Created `index.html`, `package.json`, `.gitignore`, `src/main.js`, `src/engine/`, `src/ui/`, `src/data/`, `tests/setup.test.js`, `README.md`, `BUILD_LOG.md`. | `npm test` (4/4); Node HTTP probe `/` and `/src/main.js` | PASS | `5770f49` |
| 2026-12-22 15:19 IST | Section 1: GitHub remote | Added `origin` remote pointing to `https://github.com/sudipseth416-cmyk/Snooze_Criminal.git`. | `git remote -v` | PASS | pending |
| 2026-12-22 15:28 IST | Data layer (`src/data/`) | Created `config.js`, `rounds.js`, `events.js`, `titles.js`, `text.js` with all 5 days, 6 extra events, clues, suspects, Saturday night prep, shop items, titles, and share formatter. Zero hardcoded round logic. | `validateGameData()` in `npm test` + simulation tests | PASS | pending |
| 2026-12-22 15:28 IST | Game engine (`src/engine/`) | Built `rng.js`, `clock.js`, `validate.js`, `save.js`, `scoring.js`, `engine.js`. Covers clock/idle tick, low-energy +25% slowdown, parallel rice cooking (`ready`/`burnt`), carryover penalties, water window, garbage deadline, ID card forget chance, events, travel crisis (free path), finale accusation, secret Sunday calendar ending, shop, judge mode isolation, safe `localStorage`. | `npm test` (Node v24.20.0) — initial run caught Day 1 1-action Mom call pausing idle tick in rice test; adjusted test to Day 3 & re-ran | PASS (18/18 tests) | pending |
| 2026-12-22 15:29 IST | Neon Mohalla UI, SVG art & Web Audio (`src/ui/`) | Built `styles.css` (sunset palette, 360px mobile-first, >=44px tap targets, shake/pop/stamp/parallax, reduced motion), `art.js` (original skyline, layered interactive room, 7-mood portraits, parallax street travel, mini-map), `sound.js` (original Web Audio retro synth loop speeding up in last 15 min + 10 SFX + mute), `app.js` (full flow, keyboard Enter/Space hotspot support, clipboard share fallback, judge selector). | Node HTTP probe across all 17 assets (`200 OK`); SVG integrity check across 37 renders (0 `undefined`/`NaN`); fixed missing `stroke` attribute on default avatar eye path | PASS | pending |
| 2026-12-22 15:30 IST | Live browser visual & interaction test | Verify layout, screenshots at 360px & desktop, tap flow, audio autoplay & console errors in Chrome/Edge | `Get-Command chrome,msedge` found neither on PATH in sandbox | NOT TESTED (no browser binary on PATH in sandbox; recommend testing live GitHub Pages URL or opening locally) | pending |
| 2026-12-22 15:30 IST | GitHub push & Pages deployment | Push `main` to `origin` and verify GitHub Pages live link | `git push -u origin main` succeeded (`390d644`); Pages toggle pending in repo Settings | PASS (pushed); Pages NOT TESTED | `390d644` |
| 2026-12-22 15:40 IST | Major Gameplay & Visual Upgrade | Added Detective Case Board, Morning Flow Streak, Daily Bonus Objectives, 2 AM Flashbacks, `power_cut`, `mom_followup`, 3 new Shop gear upgrades, 5-choice/3-pick Saturday Night Prep, Live Analog Wall Clock, dust motes, urgent tint, Day 2 window garbage van, Season dots, Time Breakdown bars, Coach Tip, and 4 new SFX. | `npm test` (20/20); SVG integrity (40/40); pushed `fbb83f6` | PASS | `fbb83f6` |
| 2026-12-22 15:41 IST | Bugfix: Whole-screen blink on clock tick | Removed `fadeInUp` replay from steady `.screen` (moved to `.screen-enter` only on actual screen transitions). Replaced full `root.innerHTML` rebuild on 1s `clockTimer`, `addToast()`, and `addFloatPop()` with in-place DOM updates for `.hud-clock`, `.hud-clock-wrap.urgent`, SVG `#room-clock-hour`/`#room-clock-min` hands, `.alert-strip`, `.toast-layer`, and `.float-layer`. Audio loop/ticks continue uninterrupted. | `npm test` (20/20); SVG check (40/40) | PASS | pending |

## Known Bugs

- None blocking gameplay found in automated engine/simulation tests (18/18 pass).
- Minor note: first Day 1 chore triggers Mom's call interrupt immediately (intentional comedy drama; pauses clock cleanly).
- Visual browser QA (360×640 overflow, portrait alignment, audio unlock) has not yet been executed in a real browser engine in this environment.

## Removed Features

- None.

# Snooze Criminal

**Tagline:** Who is ruining your mornings?

A mobile-first browser game built for **Larpathon (22 December 2026)** using vanilla HTML, CSS, and JavaScript (ES modules) with zero build step and zero runtime dependencies.

## The Problem

A college student wakes up late (9:30 AM), has to finish morning chores, and still needs to reach class by 11:00 AM. **Snooze Criminal** turns that daily rush into quick, funny, real-life decisions about time, energy, multitasking, and money.

## Project Status

- **Section 1 (Project Setup):** Complete — clean ES module shell, directory layout, Node test runner, initial `BUILD_LOG.md`.
- Game engine, Neon Mohalla room UI, days 1–5, shop, audio, and finale will be built in subsequent sections.

## Project Structure

```text
index.html          # Mobile-first ES module entry page
package.json        # ES module config & Node test script
src/
  main.js           # Module bootstrap
  engine/           # Game clock, state, tasks, events, scoring, save
  ui/               # Screens, animation, Web Audio sound
  data/             # Config, rounds, events, dialogue, clues, titles
tests/              # Automated tests (Node built-in test runner)
BUILD_LOG.md        # Timestamped IST build and QA log
README.md           # Project overview and instructions
```

## How to Run Locally

Because ES modules require HTTP(S) rather than `file://`, serve the project directory with any static server:

```powershell
# Python (if installed)
python -m http.server 8000
```

Or with Node (via `npx`):

```powershell
npx --yes serve .
```

Then open `http://localhost:8000` (or the URL printed by `serve`) in your browser.

## How to Run Tests

Requires Node.js 20+:

```powershell
npm test
```

## GitHub Pages Deployment

Push the repository to a **public GitHub repo** created after **11:45 AM IST on 22 December 2026**, then enable **Settings → Pages → Deploy from a branch → `main` / `/ (root)`**. All asset paths are relative (`./`), so it runs directly on GitHub Pages with no build step.

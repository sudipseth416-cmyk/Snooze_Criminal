# Snooze Criminal

**Tagline:** Who is ruining your mornings?

A mobile-first, 1980s **Neon Mohalla** browser game built for **Larpathon (22 December 2026)** using vanilla HTML, CSS, and JavaScript (ES modules). Zero build step, zero external assets, zero runtime dependencies.

## The Problem

A college student wakes up late (9:30 AM), has to finish morning chores, and still needs to reach class by 11:00 AM. **Snooze Criminal** turns that daily rush into funny, high-stakes choices about time, energy, multitasking, and money.

> *"I wake up late and have to finish my chores and still reach college by 11. Snooze Criminal turns that rush into choices about time, energy and money, and reveals that a ruined morning starts the night before."*
>
> **Devpost check:** Verified against the built game — wake up 9:30 AM, class 11:00 AM, real-time decision pressure (1 sec = 1 min), low-energy slowdown (<30), rice multitasking, travel/shop economy, and Day 5 Saturday-night-prep + late-night-self reveal.

## How to Play

1. **Guess your arrival time** before starting the morning.
2. **Tap room objects** (bed, bathroom, stove, desk, dustbin, calendar, door) instead of boring menus.
3. **Multitask the pressure cooker:** rice cooks in 15 min while you finish other chores — collect it within 5 min of the whistle or it burns!
4. **Watch the clock:** 1 real second = 1 game minute while deciding. Below 30 energy, tasks take 25% longer. Last 15 minutes flash red and speed up the retro synth loop.
5. **Inspect clues** (3 min each) across all 5 days (Wednesday–Sunday) to solve who keeps ruining your mornings.
6. **Pick your ride** (Bus ₹0, Auto ₹30, or unlock Cycle ₹150 / Scooty ₹400 permanently in the Mohalla Shop).
7. **Look at the wall calendar** from Day 1 onward… observant players can find a secret ending on Sunday.

## Five Days (Data-Driven Rounds)

| Day | Round | Twist | Lesson |
|---|---|---|---|
| Wednesday | The Alarm That Never Rang | Fleeing snooze button; Mom calls | Set priorities |
| Thursday | The Vanishing Sock | Garbage van at 9:45 AM; missing sock | Fixed deadlines first |
| Friday | The Empty Buckets | 3-minute water window (9:42–9:45) + rice | Multitask |
| Saturday | The Flat Tyre | Borrowed scooty puncture, Sheru the dog, 4% battery (free backup path!) | Keep a backup plan |
| Sunday | The Special Exam | Saturday night prep, WhatsApp forward, accusation & gate reveal | Prepare the night before |

**Extra events (data-driven):** wet jeans, missing keys (in your hand), roommate stuck in bathroom, chatty Sharma Uncle, wrong bus, unreliable "Sir is absent" forward.

## Project Structure

```text
index.html          # Mobile-first ES module entry page
package.json        # ES module config & Node test script
src/
  main.js           # Module bootstrap
  data/             # 100% data-driven config, rounds, events, clues, titles, copy
    config.js
    rounds.js
    events.js
    titles.js
    text.js
  engine/           # Pure, zero-DOM game engine
    engine.js       # Full session state machine
    clock.js        # Time formatting, on-time cutoff, low-energy scaling
    rng.js          # Seeded PRNG (Mulberry32)
    scoring.js      # Score, rewards, biggest time waster, earned titles
    save.js         # Safe localStorage load/save/clear
    validate.js     # Startup schema validator
  ui/               # Neon Mohalla UI, original inline SVG art & Web Audio synth
    app.js
    art.js
    sound.js
    styles.css
tests/
  setup.test.js
  engine.test.js
  simulations.test.js
BUILD_LOG.md
README.md
```

## How to Run Locally

ES modules require HTTP(S), not `file://`:

```powershell
python -m http.server 8000
```

Or with Node:

```powershell
npx --yes serve .
```

Open `http://localhost:8000` (best experienced at phone width `360 px` or centered desktop frame).

## How to Run Tests

Requires Node.js 20+:

```powershell
npm test
```

Tests verify:
- On-time cutoff (`10:59` and `11:00` on time, `11:01` late)
- Low-energy slowdown (`<30` energy = +25% rounded up)
- Parallel rice cooking (`readyAt + 5` collected vs `+6` burnt)
- Zero-negative-coins enforcement & unaffordable choice refusal
- Shop permanent unlocks & duplicate-buy prevention
- Seeded determinism
- Missing / corrupt / negative / throwing `localStorage` safety
- Data schema validation
- Win AND lose simulation for all 5 days
- Full Day 1→5 campaign carryover (clues + penalties)
- Zero-coin / low-energy Day 4 non-soft-lock
- Secret Sunday calendar ending (`Legend`) & Judge mode save isolation

## 90-Second Demo Script (Spoiler-Free)

- **0:00–0:15 (The Problem):** Open title screen (`Snooze Criminal — Who is ruining your mornings?`). Hit **PLAY**. Mention the real student problem: waking up at 9:30 AM with class at 11:00 AM.
- **0:15–0:35 (Chores & Multitasking):** Lock arrival guess. Catch the runaway **Snooze** button! Enter the **Neon Mohalla** room, start rice on the stove (4m active, 15m cooking), clean the bed & grab the bag while it steams.
- **0:35–0:55 (A Disaster):** Answer **Mom's call** mid-rush, watch the clock enter the red last-15-minute panic zone (synth speeds up!), or miss the rice whistle and trigger **SMOKE / burnt rice**!
- **0:55–1:12 (A Clue — No Culprit Reveal!):** Tap the glowing sparkle on the desk to inspect the **Toothpaste Thumbprint** clue (3m). Tease: *"Wait… why is there toothpaste on my alarm off button?"*
- **1:12–1:30 (Travel, Stamp & Shop):** Exit through the door, take the **Bus / Auto** through the scrolling parallax Mohalla street, slam the **REACHED!** / **BUSTED!** stamp report with biggest time waster + funny title + Share button. End on **Mohalla Shop** & **Judge Day Selector**!

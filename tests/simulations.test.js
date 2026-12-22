import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG } from "../src/data/config.js";
import { ROUNDS } from "../src/data/rounds.js";
import { CLUES, EXTRA_EVENTS, NIGHT_PREP_CHOICES, SUSPECTS } from "../src/data/events.js";
import { TITLES } from "../src/data/titles.js";
import { createGameSession } from "../src/engine/engine.js";
import { createDefaultSave } from "../src/engine/save.js";

function makeSession(seed = "sim-seed", saveData = null, judgeMode = false) {
  return createGameSession({
    seed,
    config: CONFIG,
    rounds: ROUNDS,
    events: EXTRA_EVENTS,
    clues: CLUES,
    titles: TITLES,
    suspects: SUSPECTS,
    nightPrepChoices: NIGHT_PREP_CHOICES,
    saveData,
    judgeMode,
  });
}

function drainEvents(session, preferFree = true) {
  let guard = 0;
  while (session.getSnapshot().day.activeEvent && guard < 10) {
    const ev = session.getSnapshot().day.activeEvent;
    const free = ev.choices.find((c) => !c.cost || c.cost === 0);
    const chosen = preferFree && free ? free : ev.choices[0];
    const res = session.chooseEventOption(ev.id, chosen.id);
    assert.equal(res.ok, true, `Failed resolving event ${ev.id}`);
    guard += 1;
  }
}

test("all 5 days are individually winnable (on time)", () => {
  for (let i = 0; i < ROUNDS.length; i += 1) {
    const s = makeSession(`win-day-${i}`);
    s.startDay(i);
    if (ROUNDS[i].hasNightPrep) {
      s.applyNightPrep(["pack_bag_night", "set_three_alarms"]);
    }
    s.setGuessArrival(640);
    if (s.getSnapshot().day.phase === "snooze") {
      s.resolveSnooze({ caught: true });
    }
    // Fast smart decisions
    s.performTask("dress", "proper");
    drainEvents(s);
    s.performTask("garbage", "proper");
    drainEvents(s);
    s.performTask("freshen", "rushed");
    drainEvents(s);
    const travel = s.selectTravel("bus");
    assert.equal(travel.ok, true, `Day ${i + 1} travel failed`);
    drainEvents(s);
    if (s.getSnapshot().day.phase === "accusation") {
      s.submitAccusation("me");
    }
    const report = s.getSnapshot().day.report;
    assert.ok(report, `Day ${i + 1} missing report`);
    assert.equal(report.onTime, true, `Day ${i + 1} should be winnable, arrived ${report.arrivalLabel}`);
  }
});

test("all 5 days are individually losable (late)", () => {
  for (let i = 0; i < ROUNDS.length; i += 1) {
    const s = makeSession(`lose-day-${i}`);
    s.startDay(i);
    if (ROUNDS[i].hasNightPrep) {
      s.applyNightPrep(["one_more_reel"]);
    }
    s.setGuessArrival(645);
    if (s.getSnapshot().day.phase === "snooze") {
      s.resolveSnooze({ caught: false });
    }
    s.tickIdle(55);
    s.performTask("freshen", "proper");
    drainEvents(s);
    s.selectTravel("bus");
    drainEvents(s);
    if (s.getSnapshot().day.phase === "accusation") {
      s.submitAccusation("roommate");
    }
    const report = s.getSnapshot().day.report;
    assert.ok(report, `Day ${i + 1} missing report`);
    assert.equal(report.onTime, false, `Day ${i + 1} should be losable, arrived ${report.arrivalLabel}`);
  }
});

test("full campaign Day 1 to Day 5 carries over clues and next-day penalties", () => {
  const s = makeSession("campaign-run-1");
  for (let i = 0; i < ROUNDS.length; i += 1) {
    s.startDay(i);
    if (i === 1) {
      // Penalty from skipping garbage on Day 1 should carry into Day 2
      assert.ok(s.getSnapshot().day.carryoverPenalties.extraCleanMin > 0);
    }
    if (ROUNDS[i].hasNightPrep) {
      s.applyNightPrep(["pack_bag_night", "set_three_alarms"]);
    }
    s.setGuessArrival(655);
    if (s.getSnapshot().day.phase === "snooze") s.resolveSnooze({ caught: true });
    if (i === 0) s.performTask("garbage", "skip");
    s.inspectClue();
    drainEvents(s);
    s.selectTravel("bus");
    drainEvents(s);
    if (s.getSnapshot().day.phase === "accusation") {
      s.submitAccusation("me");
    }
    assert.ok(s.getSnapshot().day.report);
  }
  const finalSave = s.getSave();
  assert.equal(finalSave.cluesFound.length, 5);
  assert.equal(finalSave.finaleCompleted, true);
  assert.ok(finalSave.coins >= 0);
});

test("zero coins and very low energy never soft-lock Day 4 travel crisis", () => {
  const s = makeSession("broke-run", { ...createDefaultSave(CONFIG), coins: 0 });
  s.startDay(3); // Day 4
  s.setGuessArrival(655);
  s.performTask("freshen", "rushed");
  s.performTask("clean", "proper");
  s.performTask("dress", "proper");
  const tr = s.selectTravel("bus");
  assert.equal(tr.ok, true);
  // Every event must have a selectable zero-coin choice
  drainEvents(s, true);
  assert.equal(s.getSnapshot().day.phase, "report");
  assert.ok(s.getSave().coins >= 0);
});

test("secret calendar ending only works on Sunday and awards Legend title", () => {
  const s = makeSession("secret-test");
  s.startDay(0); // Wednesday
  s.setGuessArrival(650);
  assert.equal(s.triggerSecretEnding().ok, false);

  s.startDay(4); // Sunday
  s.applyNightPrep(["pack_bag_night"]);
  s.setGuessArrival(650);
  const res = s.triggerSecretEnding();
  assert.equal(res.ok, true);
  assert.equal(res.report.title.name, "Legend");
  assert.equal(res.report.stampKey, "legend");
});

test("judge mode does not overwrite saved progress", () => {
  const baseSave = { ...createDefaultSave(CONFIG), coins: 77, currentDayIndex: 1, cluesFound: ["clue_day1"] };
  const s = makeSession("judge-seed", baseSave, true);
  s.startDay(4);
  s.applyNightPrep(["pack_bag_night"]);
  s.setGuessArrival(650);
  s.inspectClue();
  s.selectTravel("bus");
  drainEvents(s);
  s.submitAccusation("me");
  assert.equal(s.getSave().coins, 77);
  assert.equal(s.getSave().cluesFound.length, 1);
  assert.equal(s.getSave().finaleCompleted, false);
});

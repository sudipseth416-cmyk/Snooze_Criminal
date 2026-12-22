import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG } from "../src/data/config.js";
import { ROUNDS } from "../src/data/rounds.js";
import { CLUES, EXTRA_EVENTS, NIGHT_PREP_CHOICES, SUSPECTS } from "../src/data/events.js";
import { TITLES } from "../src/data/titles.js";
import { createGameSession } from "../src/engine/engine.js";
import { isOnTime, scaleTaskMinutes, formatTime } from "../src/engine/clock.js";
import { loadSave, persistSave, clearSave, createDefaultSave } from "../src/engine/save.js";
import { validateGameData } from "../src/engine/validate.js";
import { getMorningStatus, formatShareText, buildChallengeUrl } from "../src/data/text.js";

function makeSession(overrides = {}) {
  return createGameSession({
    seed: overrides.seed ?? "test-seed-42",
    config: overrides.config ?? CONFIG,
    rounds: overrides.rounds ?? ROUNDS,
    events: overrides.events ?? EXTRA_EVENTS,
    clues: overrides.clues ?? CLUES,
    titles: overrides.titles ?? TITLES,
    suspects: overrides.suspects ?? SUSPECTS,
    nightPrepChoices: NIGHT_PREP_CHOICES,
    saveData: overrides.saveData ?? null,
    judgeMode: overrides.judgeMode ?? false,
  });
}

test("clock boundary: 10:59 and 11:00 are on time, 11:01 is late", () => {
  assert.equal(formatTime(659), "10:59 AM");
  assert.equal(formatTime(660), "11:00 AM");
  assert.equal(formatTime(661), "11:01 AM");
  assert.equal(isOnTime(659, CONFIG.classTimeMin), true);
  assert.equal(isOnTime(660, CONFIG.classTimeMin), true);
  assert.equal(isOnTime(661, CONFIG.classTimeMin), false);
});

test("low energy below 30 slows tasks by 25% rounded up", () => {
  assert.equal(scaleTaskMinutes(20, 30, CONFIG), 20);
  assert.equal(scaleTaskMinutes(20, 29, CONFIG), 25);
  assert.equal(scaleTaskMinutes(10, 20, CONFIG), 13);
  assert.equal(scaleTaskMinutes(5, 10, CONFIG), 7);
  assert.equal(scaleTaskMinutes(0, 5, CONFIG), 0);
});

test("parallel rice cooking: collected just in time vs burnt 1 minute too late", () => {
  // Start rice on Day 3 (no 1-action call interrupt): 9:30 + 4m = 9:34 (574), ready 9:49 (589), burns > 9:54 (594)
  const s1 = makeSession();
  s1.startDay(2);
  s1.setGuessArrival(655);
  s1.performTask("tiffin", "proper");
  assert.equal(s1.getSnapshot().day.rice.status, "cooking");
  assert.equal(s1.getSnapshot().day.rice.readyAtMin, 589);
  assert.equal(s1.getSnapshot().day.rice.burnAtMin, 594);

  // Advance exactly to 594 (9:54 AM — last legal minute)
  s1.tickIdle(20);
  assert.equal(s1.getSnapshot().day.clockMin, 594);
  assert.equal(s1.getSnapshot().day.rice.status, "ready");
  const collected = s1.collectRice();
  assert.equal(collected.ok, true);
  assert.equal(collected.status, "collected");
  assert.equal(s1.getSnapshot().day.rice.status, "collected");

  // Just too late: advance to 595 (9:55 AM — 1 minute past grace window)
  const s2 = makeSession();
  s2.startDay(2);
  s2.setGuessArrival(655);
  s2.performTask("tiffin", "proper");
  s2.tickIdle(21);
  assert.equal(s2.getSnapshot().day.clockMin, 595);
  assert.equal(s2.getSnapshot().day.rice.status, "burnt");
  const burnt = s2.collectRice();
  assert.equal(burnt.ok, true);
  assert.equal(burnt.status, "burnt");
});

test("coins never go below zero and unaffordable choices are refused", () => {
  const s = makeSession({ saveData: { ...createDefaultSave(CONFIG), coins: 20 } });
  s.startDay(0);
  s.setGuessArrival(655);
  s.resolveSnooze({ caught: true });

  const buyCycle = s.buyShopItem("cycle");
  assert.equal(buyCycle.ok, false);
  assert.equal(s.getSave().coins, 20);

  const takeAuto = s.selectTravel("auto");
  assert.equal(takeAuto.ok, false);
  assert.equal(s.getSave().coins, 20);

  const takeBus = s.selectTravel("bus");
  assert.equal(takeBus.ok, true);
  assert.ok(s.getSave().coins >= 0);
});

test("shop purchases unlock permanent travel options and prevent duplicate buy", () => {
  const s = makeSession({ saveData: { ...createDefaultSave(CONFIG), coins: 500 } });
  assert.equal(s.buyShopItem("cycle").ok, true);
  assert.equal(s.getSave().coins, 350);
  assert.equal(s.buyShopItem("cycle").ok, false);
  assert.equal(s.getSave().coins, 350);

  const cycleOpt = s.getTravelOptions().find((o) => o.id === "cycle");
  assert.equal(cycleOpt.unlocked, true);
  assert.equal(cycleOpt.selectable, true);
});

test("same seed and same choices produce identical reports", () => {
  const runOnce = (seed) => {
    const s = makeSession({ seed });
    s.startDay(0);
    s.setGuessArrival(655);
    s.resolveSnooze({ caught: true });
    s.performTask("dress", "rushed");
    s.performTask("clean", "proper");
    s.inspectClue();
    const res = s.selectTravel("auto");
    // Drain any triggered event deterministically
    let guard = 0;
    while (s.getSnapshot().day.activeEvent && guard < 5) {
      const ev = s.getSnapshot().day.activeEvent;
      s.chooseEventOption(ev.id, ev.choices[0].id);
      guard += 1;
    }
    return { res, report: s.getSnapshot().day.report, forgotId: s.getSnapshot().day.forgotId };
  };

  const a = runOnce("repeatable-seed-999");
  const b = runOnce("repeatable-seed-999");
  assert.deepEqual(a.report, b.report);
  assert.equal(a.forgotId, b.forgotId);
});

test("save/load handles missing, corrupt, negative, and throwing storage safely", () => {
  const emptyStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const loadedEmpty = loadSave(emptyStorage, CONFIG);
  assert.equal(loadedEmpty.coins, CONFIG.initialCoins);

  const corruptStorage = { getItem: () => "{broken json!!!", setItem: () => {} };
  const loadedCorrupt = loadSave(corruptStorage, CONFIG);
  assert.equal(loadedCorrupt.coins, CONFIG.initialCoins);

  const negativeStorage = {
    getItem: () => JSON.stringify({ coins: -999, inventory: [123, "cycle", "cycle"], currentDayIndex: -4 }),
  };
  const loadedNeg = loadSave(negativeStorage, CONFIG);
  assert.equal(loadedNeg.coins, CONFIG.initialCoins);
  assert.deepEqual(loadedNeg.inventory, ["cycle"]);
  assert.equal(loadedNeg.currentDayIndex, 0);

  const blockedStorage = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("SecurityError"); },
    removeItem: () => { throw new Error("SecurityError"); },
  };
  assert.equal(loadSave(blockedStorage, CONFIG).coins, CONFIG.initialCoins);
  assert.equal(persistSave(blockedStorage, loadedEmpty, CONFIG), false);
  assert.equal(clearSave(blockedStorage, CONFIG), false);
});

test("data validator rejects broken data with clear error messages", () => {
  assert.doesNotThrow(() =>
    validateGameData({
      config: CONFIG,
      rounds: ROUNDS,
      events: EXTRA_EVENTS,
      clues: CLUES,
      titles: TITLES,
      suspects: SUSPECTS,
    })
  );

  assert.throws(
    () =>
      validateGameData({
        config: { ...CONFIG, classTimeMin: 500 },
        rounds: ROUNDS,
        events: EXTRA_EVENTS,
        clues: CLUES,
        titles: TITLES,
        suspects: SUSPECTS,
      }),
    /classTimeMin/
  );

  assert.throws(
    () =>
      validateGameData({
        config: CONFIG,
        rounds: [{ id: "bad", dayName: "X", title: "Bad", clueId: "nonexistent" }],
        events: EXTRA_EVENTS,
        clues: CLUES,
        titles: TITLES,
        suspects: SUSPECTS,
      }),
    /nonexistent/
  );
});

test("gear upgrades apply flask shield, id lanyard immunity, and powerbank threshold", () => {
  const s = makeSession({
    saveData: {
      ...createDefaultSave(CONFIG),
      coins: 500,
      inventory: ["flask", "id_lanyard", "powerbank"],
    },
  });
  s.startDay(0);
  s.setGuessArrival(655);
  s.resolveSnooze({ caught: true });

  // Flask shields first 10 energy drain
  assert.equal(s.getSnapshot().day.energy, 100);
  s.performTask("clean", "proper"); // -10 energy absorbed by flask
  assert.equal(s.getSnapshot().day.energy, 100);

  // Drain Mom's call triggered after action 1
  if (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }

  // Spare ID Lanyard prevents ID forget even on skip
  const dress = s.performTask("dress", "skip");
  assert.equal(dress.ok, true);
  assert.equal(dress.forgotId, false);
  assert.equal(s.getSnapshot().day.forgotId, false);
});

test("momentum streak, bonus objective, time breakdown, and coach tip populate report", () => {
  const s = makeSession({ seed: "combo-seed" });
  s.startDay(2); // Day 3: catch water window bonus
  s.setGuessArrival(655);
  s.performTask("tiffin", "proper"); // combo 1
  s.tickIdle(8); // 9:34 -> 9:42 (water window active!)
  assert.equal(s.getSnapshot().day.waterWindow.status, "active");
  const water = s.fillWater(); // combo 2
  assert.equal(water.ok, true);
  // Drain roommate bathroom event if triggered after action 2
  while (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }
  s.inspectClue(); // combo 3
  const tr = s.selectTravel("bus");
  assert.equal(tr.ok, true);
  let guard = 0;
  while (s.getSnapshot().day.activeEvent && guard < 10) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
    guard += 1;
  }
  const report = s.getSnapshot().day.report;
  assert.ok(report);
  assert.ok(report.maxComboStreak >= 3);
  assert.equal(report.bonusObjective.achieved, true);
  assert.equal(report.coinBreakdown.bonusCoins, 35);
  assert.ok(Array.isArray(report.timeBreakdown) && report.timeBreakdown.length > 0);
  assert.equal(typeof report.coachTip, "string");
  assert.equal(report.biggestTimeWaster.label.startsWith("Travel ("), false);
});

test("WhatsApp status and share caption are structured and spoiler-free", () => {
  const onTimeStatus = getMorningStatus({ onTime: true, guessDiffMin: 3, riceStatus: "collected", lateMin: 0 });
  assert.match(onTimeStatus, /11:00 AM/);

  const burntStatus = getMorningStatus({ onTime: false, guessDiffMin: 15, riceStatus: "burnt", lateMin: 8 });
  assert.match(burntStatus, /cooker/i);

  const caption = formatShareText({
    dayName: "Wednesday",
    title: "Morning Survivor",
    guessLabel: "10:50 AM",
    actualLabel: "10:44 AM",
    outcome: "REACHED!",
    cluesFound: 1,
    totalClues: 5,
    status: onTimeStatus,
    score: 169,
    coinsEarned: 125,
  });
  assert.match(caption, /Snooze Criminal/);
  assert.match(caption, /github\.io\/Snooze_Criminal/);
  assert.doesNotMatch(caption, /late-night self/i);
});

test("attendance tracker, medals, emoji strip, and daily streak work accurately", () => {
  const s = createGameSession({
    seed: "sc-daily-2026-12-22",
    config: CONFIG,
    rounds: ROUNDS,
    events: EXTRA_EVENTS,
    clues: CLUES,
    titles: TITLES,
    suspects: SUSPECTS,
    nightPrepChoices: NIGHT_PREP_CHOICES,
    dailyDateKey: "2026-12-22",
  });
  s.startDay(2); // Day 3
  s.setGuessArrival(655);
  s.performTask("tiffin", "proper");
  s.tickIdle(8); // 9:42 water window active
  s.fillWater();
  while (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }
  s.inspectClue();
  s.selectTravel("bus");
  while (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }
  const r = s.getSnapshot().day.report;
  assert.equal(r.attendanceBefore, 76);
  assert.equal(r.attendanceAfter, 78);
  assert.equal(r.attendanceSafe, true);
  assert.equal(r.medal.id, "gold");
  assert.match(r.emojiStrip, /🔍✅/);
  assert.equal(s.getSave().dailyStreak, 1);
  assert.equal(s.getSave().lastDailyDate, "2026-12-22");

  // Replaying same date key should not double-increment streak
  const s2 = createGameSession({
    seed: "sc-daily-2026-12-22",
    config: CONFIG,
    rounds: ROUNDS,
    events: EXTRA_EVENTS,
    clues: CLUES,
    titles: TITLES,
    suspects: SUSPECTS,
    nightPrepChoices: NIGHT_PREP_CHOICES,
    saveData: s.getSave(),
    dailyDateKey: "2026-12-22",
  });
  s2.startDay(0);
  s2.setGuessArrival(650);
  s2.resolveSnooze({ caught: true });
  s2.selectTravel("bus");
  assert.equal(s2.getSave().dailyStreak, 1);
});

test("travel dodge saves 2 minutes and can flip a late arrival into an on-time win", () => {
  const s = makeSession({ seed: "dodge-test" });
  s.startDay(2); // Day 3
  s.setGuessArrival(660);
  s.tickIdle(52); // 10:22 AM (622)
  s.selectTravel("bus"); // +40m => 11:02 AM (662, late!)
  while (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }
  assert.equal(s.getSnapshot().day.report.onTime, false);
  assert.equal(s.getSnapshot().day.report.attendanceAfter, 72);

  const dodge = s.applyTravelDodge(2);
  assert.equal(dodge.ok, true);
  const after = s.getSnapshot().day.report;
  assert.equal(after.arrivalMin, 660);
  assert.equal(after.onTime, true);
  assert.equal(after.attendanceAfter, 78);
  assert.equal(s.getSave().attendancePct, 78);
  assert.match(after.emojiStrip, /💨/);

  // Double dodge blocked
  assert.equal(s.applyTravelDodge(2).ok, false);

  // Challenge URL round-trip
  const url = buildChallengeUrl({ dayIndex: 2, seed: "dodge-test", targetMin: 660 });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("day"), "2");
  assert.equal(parsed.searchParams.get("seed"), "dodge-test");
  assert.equal(parsed.searchParams.get("beat"), "660");
});

test("walk option and 2.5D commute bonus work cleanly without double apply", () => {
  const s = makeSession({ seed: "commute-test" });
  s.startDay(2); // Day 3
  s.setGuessArrival(660);
  const walkOpt = s.getTravelOptions().find((o) => o.id === "walk");
  assert.ok(walkOpt);
  assert.equal(walkOpt.cost, 0);
  assert.equal(walkOpt.selectable, true);
  assert.equal(walkOpt.physics.actionLabel, "RUN");

  s.tickIdle(47); // 10:17 AM (617)
  s.selectTravel("walk"); // +48m => 11:05 AM (665, late!)
  while (s.getSnapshot().day.activeEvent) {
    const ev = s.getSnapshot().day.activeEvent;
    s.chooseEventOption(ev.id, ev.choices[0].id);
  }
  assert.equal(s.getSnapshot().day.report.onTime, false);

  const bonus = s.applyCommuteBonus({ savedMinutes: 5, hits: 0, boosts: 3 });
  assert.equal(bonus.ok, true);
  assert.equal(s.getSnapshot().day.report.arrivalMin, 660);
  assert.equal(s.getSnapshot().day.report.onTime, true);
  assert.equal(s.applyCommuteBonus({ savedMinutes: 5 }).ok, false);
});

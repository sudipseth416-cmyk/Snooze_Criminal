import { createRng } from "./rng.js";
import { formatTime, isOnTime, isUrgentWindow, scaleTaskMinutes } from "./clock.js";
import { calculateReport } from "./scoring.js";
import { createDefaultSave, sanitizeSave } from "./save.js";
import { validateGameData } from "./validate.js";

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function addBucket(buckets, label, minutes) {
  if (minutes <= 0) return;
  buckets[label] = (buckets[label] ?? 0) + minutes;
}

export function createGameSession({
  seed = "snooze-default",
  config,
  rounds,
  events,
  clues,
  titles,
  suspects,
  nightPrepChoices = [],
  saveData = null,
  judgeMode = false,
  dailyDateKey = null,
  challengeTargetMin = null,
}) {
  validateGameData({ config, rounds, events, clues, titles, suspects });

  const rng = createRng(seed);
  const save = saveData ? sanitizeSave(saveData, config) : createDefaultSave(config);
  const totalClues = Object.keys(clues || {}).length;

  let dayState = null;

  function getRound(dayIndex) {
    const idx = clamp(dayIndex, 0, rounds.length - 1);
    return rounds[idx];
  }

  function findTwist(round, type) {
    return (round.twists || []).find((t) => t.type === type) ?? null;
  }

  function getGearEffects() {
    const agg = { bonusStartEnergy: 0, immuneIdForget: false, lowEnergyThresholdDelta: 0 };
    for (const itemId of save.inventory || []) {
      const item = (config.shopItems || []).find((i) => i.id === itemId);
      const eff = item?.effect;
      if (!eff) continue;
      if (eff.bonusStartEnergy) agg.bonusStartEnergy += eff.bonusStartEnergy;
      if (eff.immuneIdForget) agg.immuneIdForget = true;
      if (eff.lowEnergyThresholdDelta) agg.lowEnergyThresholdDelta += eff.lowEnergyThresholdDelta;
    }
    return agg;
  }

  function getEffectiveConfig() {
    const gear = getGearEffects();
    return {
      ...config,
      lowEnergyThreshold: Math.max(0, config.lowEnergyThreshold + gear.lowEnergyThresholdDelta),
    };
  }

  function bumpCombo() {
    if (!dayState) return;
    dayState.comboStreak += 1;
    if (dayState.comboStreak > dayState.maxComboStreak) {
      dayState.maxComboStreak = dayState.comboStreak;
    }
  }

  function resetCombo() {
    if (!dayState) return;
    dayState.comboStreak = 0;
  }

  function startDay(dayIndex = save.currentDayIndex) {
    const idx = clamp(dayIndex, 0, rounds.length - 1);
    const round = getRound(idx);
    const gear = getGearEffects();
    const snoozeTwist = findTwist(round, "fleeing_snooze");
    const deadlineTwist = findTwist(round, "deadline_task");
    const utilityTwist = findTwist(round, "utility_window");
    const callTwist = findTwist(round, "interrupt_call");
    const searchTwist = findTwist(round, "spot_search");
    const travelCrisisTwist = findTwist(round, "travel_crisis");

    const carryover = judgeMode
      ? { searchExtraMin: 0, extraCleanMin: 0 }
      : { ...save.nextDayPenalties };

    dayState = {
      dayIndex: idx,
      roundId: round.id,
      phase: round.hasNightPrep ? "night_prep" : "guess",
      clockMin: config.startTimeMin + (round.startTimeOffsetMin ?? 0),
      guessArrivalMin: null,
      arrivalMin: null,
      energy: clamp(config.initialEnergy + gear.bonusStartEnergy, config.minEnergy, config.maxEnergy),
      bonusEnergyShield: gear.bonusStartEnergy,
      immuneIdForget: gear.immuneIdForget,
      scoreDelta: 0,
      mood: "sleepy",
      actionsTaken: 0,
      idleMinutes: 0,
      snoozeCount: 0,
      comboStreak: 0,
      maxComboStreak: 0,
      coinsSpentToday: 0,
      completedTasks: {},
      nextDayPenaltiesEarned: { searchExtraMin: 0, extraCleanMin: 0 },
      carryoverPenalties: carryover,
      nightPrepDressReduction: 0,
      nightPrepCleanReduction: 0,
      nightPrepSkipSnooze: false,
      nightPrepDone: !round.hasNightPrep,
      rice: {
        status: "idle", // idle | cooking | ready | collected | burnt
        startedAtMin: null,
        readyAtMin: null,
        burnAtMin: null,
      },
      waterWindow: utilityTwist
        ? {
            ...utilityTwist,
            status: "waiting", // waiting | active | filled | missed
          }
        : null,
      deadlineTask: deadlineTwist
        ? {
            ...deadlineTwist,
            missed: false,
          }
        : null,
      snooze: snoozeTwist
        ? {
            ...snoozeTwist,
            resolved: false,
            jumpsDone: 0,
          }
        : null,
      activeEvent: null,
      triggeredEventIds: [],
      pendingCallTwist: callTwist ? { ...callTwist, done: false } : null,
      pendingSearchTwist: searchTwist ? { ...searchTwist, done: false } : null,
      pendingTravelCrisis: travelCrisisTwist ? { ...travelCrisisTwist, done: false } : null,
      travelChoiceId: null,
      travelDodged: false,
      travelEventsQueue: [],
      attendanceBefore: save.attendancePct ?? config.attendance?.startPct ?? 76,
      dailyDateKey,
      challengeTargetMin: Number.isFinite(challengeTargetMin) ? Math.round(challengeTargetMin) : null,
      clueId: round.clueId ?? null,
      clueCollected: false,
      forgotId: false,
      idPenaltyApplied: false,
      tags: [],
      timeBuckets: {},
      log: [],
      secretEnding: false,
      accusedSuspectId: null,
      accusedCulprit: false,
      gateRevealed: false,
      rewardsGranted: false,
      report: null,
      cluesFoundSnapshot: save.cluesFound.length,
    };

    syncTimedStates();
    return dayState;
  }

  function pushLog(message, kind = "info") {
    if (!dayState) return;
    dayState.log.push({ timeMin: dayState.clockMin, timeLabel: formatTime(dayState.clockMin), message, kind });
  }

  function syncTimedStates() {
    if (!dayState) return;
    const now = dayState.clockMin;

    // Parallel rice cooking state transitions
    if (dayState.rice.status === "cooking" || dayState.rice.status === "ready") {
      if (now > dayState.rice.burnAtMin) {
        if (dayState.rice.status !== "burnt") {
          dayState.rice.status = "burnt";
          dayState.scoreDelta -= config.rice.burntScorePenalty;
          dayState.mood = "burnt";
          resetCombo();
          pushLog("SMOKE! The rice burnt in the cooker!", "bad");
        }
      } else if (now >= dayState.rice.readyAtMin) {
        if (dayState.rice.status === "cooking") {
          dayState.rice.status = "ready";
          pushLog("WHISTLE! Rice is ready — collect within 5 min!", "warn");
        }
      }
    }

    // Deadline task (e.g., garbage van leaves at 9:45 AM)
    if (dayState.deadlineTask && !dayState.deadlineTask.missed) {
      const taskDone = Boolean(dayState.completedTasks[dayState.deadlineTask.taskId]);
      if (!taskDone && now > dayState.deadlineTask.deadlineMin) {
        dayState.deadlineTask.missed = true;
        dayState.completedTasks[dayState.deadlineTask.taskId] = {
          modeId: "missed",
          proper: false,
          minutes: 0,
        };
        if (dayState.deadlineTask.nextDayPenalty?.extraCleanMin) {
          dayState.nextDayPenaltiesEarned.extraCleanMin += dayState.deadlineTask.nextDayPenalty.extraCleanMin;
        }
        dayState.mood = "panicked";
        resetCombo();
        pushLog(dayState.deadlineTask.missedMessage, "bad");
      }
    }

    // Utility window (e.g., 3-minute water supply)
    if (dayState.waterWindow) {
      const ww = dayState.waterWindow;
      if (ww.status === "waiting" && now >= ww.windowStartMin && now <= ww.windowEndMin) {
        ww.status = "active";
        pushLog(`${ww.label} is RUNNING! Fill bucket before ${formatTime(ww.windowEndMin)}!`, "warn");
      } else if ((ww.status === "waiting" || ww.status === "active") && now > ww.windowEndMin) {
        ww.status = "missed";
        pushLog(ww.missedText, "bad");
      }
    }
  }

  function advanceMinutes(rawMinutes, bucketLabel) {
    if (!dayState || rawMinutes <= 0) return 0;
    const mins = Math.round(rawMinutes);
    dayState.clockMin += mins;
    addBucket(dayState.timeBuckets, bucketLabel, mins);
    syncTimedStates();
    return mins;
  }

  function adjustEnergy(delta) {
    if (!dayState) return 0;
    let effectiveDelta = delta;
    if (delta < 0 && dayState.bonusEnergyShield > 0) {
      const absorbed = Math.min(dayState.bonusEnergyShield, Math.abs(delta));
      dayState.bonusEnergyShield -= absorbed;
      effectiveDelta += absorbed;
    }
    dayState.energy = clamp(dayState.energy + effectiveDelta, config.minEnergy, config.maxEnergy);
    return dayState.energy;
  }

  function spendCoins(amount) {
    if (amount <= 0) return true;
    if (save.coins < amount) return false;
    save.coins -= amount;
    if (dayState) dayState.coinsSpentToday += amount;
    return true;
  }

  function addTag(tag) {
    if (tag && !dayState.tags.includes(tag)) {
      dayState.tags.push(tag);
    }
  }

  function checkRoomTriggers() {
    if (!dayState || dayState.activeEvent || dayState.phase !== "room") return null;
    const round = getRound(dayState.dayIndex);

    if (dayState.pendingCallTwist && !dayState.pendingCallTwist.done && dayState.actionsTaken >= (dayState.pendingCallTwist.triggerAfterActions ?? 1)) {
      dayState.pendingCallTwist.done = true;
      dayState.activeEvent = {
        id: "interrupt_call",
        icon: dayState.pendingCallTwist.icon,
        title: dayState.pendingCallTwist.title,
        speaker: dayState.pendingCallTwist.speaker,
        speakerMood: dayState.pendingCallTwist.speakerMood,
        text: dayState.pendingCallTwist.text,
        choices: dayState.pendingCallTwist.choices,
      };
      return dayState.activeEvent;
    }

    if (dayState.pendingSearchTwist && !dayState.pendingSearchTwist.done && dayState.actionsTaken >= (dayState.pendingSearchTwist.triggerAfterActions ?? 2)) {
      dayState.pendingSearchTwist.done = true;
      dayState.activeEvent = {
        id: "spot_search",
        icon: dayState.pendingSearchTwist.icon,
        title: dayState.pendingSearchTwist.title,
        speaker: dayState.pendingSearchTwist.speaker,
        speakerMood: dayState.pendingSearchTwist.speakerMood,
        text: dayState.pendingSearchTwist.text,
        choices: dayState.pendingSearchTwist.choices,
      };
      return dayState.activeEvent;
    }

    for (const spec of round.roomEvents || []) {
      if (dayState.triggeredEventIds.includes(spec.eventId)) continue;
      if (dayState.actionsTaken >= (spec.triggerAfterActions ?? 2)) {
        dayState.triggeredEventIds.push(spec.eventId);
        if (rng.chance(spec.chance ?? 1)) {
          const ev = events[spec.eventId];
          if (ev) {
            dayState.activeEvent = ev;
            return ev;
          }
        }
      }
    }

    return null;
  }

  function applyNightPrep(selectedIds) {
    if (!dayState) return { ok: false, reason: "No active day" };
    const picked = [...new Set(selectedIds)].slice(0, 3);
    for (const id of picked) {
      const choice = nightPrepChoices.find((c) => c.id === id);
      if (!choice) continue;
      const eff = choice.effect || {};
      if (eff.nightPrepDressReduction) dayState.nightPrepDressReduction += eff.nightPrepDressReduction;
      if (eff.nightPrepCleanReduction) dayState.nightPrepCleanReduction += eff.nightPrepCleanReduction;
      if (eff.nightPrepSkipSnooze) {
        dayState.nightPrepSkipSnooze = true;
        if (dayState.snooze) dayState.snooze.resolved = true;
      }
      if (eff.nightPrepEnergy) adjustEnergy(eff.nightPrepEnergy);
      if (eff.nightPrepScore) dayState.scoreDelta += eff.nightPrepScore;
      if (eff.nightPrepTag) addTag(eff.nightPrepTag);
      pushLog(`Night prep: ${choice.label}`, "info");
    }
    dayState.nightPrepDone = true;
    dayState.phase = "guess";
    return { ok: true, state: dayState };
  }

  function setGuessArrival(minutes) {
    if (!dayState) return { ok: false, reason: "No active day" };
    const clamped = clamp(Math.round(minutes), config.startTimeMin + 20, config.classTimeMin + 60);
    dayState.guessArrivalMin = clamped;
    dayState.phase = dayState.snooze && !dayState.snooze.resolved ? "snooze" : "room";
    pushLog(`You guessed arrival at ${formatTime(clamped)}.`, "info");
    return { ok: true, guessArrivalMin: clamped, phase: dayState.phase };
  }

  function resolveSnooze({ caught = true } = {}) {
    if (!dayState || !dayState.snooze) return { ok: false, reason: "No snooze twist active" };
    if (dayState.snooze.resolved) return { ok: false, reason: "Snooze already resolved" };
    dayState.snooze.resolved = true;
    if (caught) {
      dayState.scoreDelta += dayState.snooze.catchBonusScore ?? 0;
      dayState.mood = "happy";
      bumpCombo();
      pushLog("SMASH! Caught the rebel alarm!", "good");
    } else {
      const pen = dayState.snooze.snoozePenaltyMin ?? 3;
      dayState.snoozeCount += 1;
      resetCombo();
      advanceMinutes(pen, "Snooze button");
      dayState.mood = "panicked";
      pushLog(`Snoozed! Lost ${pen} minutes.`, "bad");
    }
    dayState.phase = "room";
    return { ok: true, caught, clockMin: dayState.clockMin };
  }

  function tickIdle(minutes = 1) {
    if (!dayState || dayState.phase !== "room" || dayState.activeEvent) {
      return { ok: false, reason: "Clock paused" };
    }
    const capped = Math.min(minutes, Math.max(0, config.maxIdleCapMin - dayState.idleMinutes));
    if (capped <= 0) return { ok: false, reason: "Idle cap reached" };
    dayState.idleMinutes += capped;
    advanceMinutes(capped, "Deciding / daydreaming");
    if (isUrgentWindow(dayState.clockMin, config.classTimeMin, config.urgentWindowMin)) {
      dayState.mood = "panicked";
    }
    return { ok: true, clockMin: dayState.clockMin, riceStatus: dayState.rice.status };
  }

  function performTask(taskId, modeId) {
    if (!dayState) return { ok: false, reason: "No active day" };
    if (dayState.phase !== "room") return { ok: false, reason: "Not in room phase" };
    if (dayState.activeEvent) return { ok: false, reason: "Resolve active event first" };

    const task = config.tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, reason: `Unknown task: ${taskId}` };

    if (dayState.completedTasks[taskId]) {
      return { ok: false, reason: `${task.name} already done today` };
    }

    const mode = task.modes.find((m) => m.id === modeId);
    if (!mode) return { ok: false, reason: `Unknown mode '${modeId}' for ${taskId}` };

    let baseMinutes = mode.minutes;
    let extraEnergy = 0;

    // Carryover penalties applied generically based on task attributes
    if (task.affectedBySearchPenalty && !mode.isSkip && dayState.carryoverPenalties.searchExtraMin > 0) {
      baseMinutes += dayState.carryoverPenalties.searchExtraMin;
    }
    if (task.id === "clean" && !mode.isSkip && dayState.carryoverPenalties.extraCleanMin > 0) {
      baseMinutes += dayState.carryoverPenalties.extraCleanMin;
    }
    if (task.id === "dress" && !mode.isSkip && dayState.nightPrepDressReduction > 0) {
      baseMinutes = Math.max(2, baseMinutes - dayState.nightPrepDressReduction);
    }
    if (task.id === "clean" && !mode.isSkip && dayState.nightPrepCleanReduction > 0) {
      baseMinutes = Math.max(2, baseMinutes - dayState.nightPrepCleanReduction);
    }
    if (
      dayState.waterWindow?.status === "missed" &&
      dayState.waterWindow.missedPenalty?.taskId === taskId &&
      !mode.isSkip
    ) {
      baseMinutes += dayState.waterWindow.missedPenalty.extraMin;
      extraEnergy -= dayState.waterWindow.missedPenalty.extraEnergyCost;
    }

    const actualMinutes = scaleTaskMinutes(baseMinutes, dayState.energy, getEffectiveConfig());
    const slowed = actualMinutes > baseMinutes;
    advanceMinutes(actualMinutes, task.name);
    adjustEnergy((mode.energyDelta ?? 0) + extraEnergy);
    dayState.scoreDelta += mode.scoreDelta ?? 0;
    addTag(mode.tag);

    let forgotId = false;
    if (mode.forgetIdChance && !dayState.immuneIdForget && rng.chance(mode.forgetIdChance)) {
      forgotId = true;
      dayState.forgotId = true;
      resetCombo();
      pushLog("Uh oh… did you leave your ID card on the desk?", "warn");
    } else if (mode.proper || mode.startsCooking) {
      bumpCombo();
    } else if (mode.isSkip) {
      resetCombo();
    }

    if (mode.nextDayPenalty) {
      dayState.nextDayPenaltiesEarned.searchExtraMin += mode.nextDayPenalty.searchExtraMin ?? 0;
      dayState.nextDayPenaltiesEarned.extraCleanMin += mode.nextDayPenalty.extraCleanMin ?? 0;
    }

    if (mode.startsCooking) {
      const readyAt = dayState.clockMin + config.rice.cookDurationMin;
      dayState.rice = {
        status: "cooking",
        startedAtMin: dayState.clockMin,
        readyAtMin: readyAt,
        burnAtMin: readyAt + config.rice.burnGraceMin,
      };
      dayState.completedTasks[taskId] = { modeId: "cooking", proper: false, minutes: actualMinutes };
    } else {
      dayState.completedTasks[taskId] = { modeId, proper: Boolean(mode.proper), minutes: actualMinutes };
    }

    dayState.actionsTaken += 1;
    dayState.mood = isUrgentWindow(dayState.clockMin, config.classTimeMin, config.urgentWindowMin)
      ? "panicked"
      : mode.proper
        ? "happy"
        : "rushed";

    pushLog(
      `${task.name}: ${mode.label}${slowed ? " (low energy +25%!)" : ""} — ${actualMinutes} min.`,
      mode.proper ? "good" : mode.isSkip ? "warn" : "info"
    );

    const triggeredEvent = checkRoomTriggers();
    return {
      ok: true,
      taskId,
      modeId,
      minutes: actualMinutes,
      slowed,
      forgotId,
      quip: mode.quip,
      triggeredEvent,
      riceStatus: dayState.rice.status,
      clockMin: dayState.clockMin,
      energy: dayState.energy,
    };
  }

  function collectRice() {
    if (!dayState) return { ok: false, reason: "No active day" };
    syncTimedStates();

    if (dayState.rice.status === "idle") {
      return { ok: false, reason: "No rice is cooking" };
    }
    if (dayState.rice.status === "cooking") {
      return { ok: false, reason: `Not ready until ${formatTime(dayState.rice.readyAtMin)}` };
    }
    if (dayState.rice.status === "collected") {
      return { ok: false, reason: "Rice already collected" };
    }

    const activeMin = scaleTaskMinutes(config.rice.collectActiveMin, dayState.energy, getEffectiveConfig());
    if (dayState.rice.status === "burnt") {
      advanceMinutes(activeMin, "Scraping burnt rice");
      adjustEnergy(config.rice.burntEnergyGain);
      dayState.completedTasks.tiffin = { modeId: "burnt", proper: false, minutes: activeMin };
      dayState.mood = "burnt";
      return { ok: true, status: "burnt", minutes: activeMin, energyGain: config.rice.burntEnergyGain };
    }

    // Just-in-time check happens BEFORE advancing clock for the scoop (or during? Spec: "within 5 min of being ready")
    if (dayState.clockMin > dayState.rice.burnAtMin) {
      dayState.rice.status = "burnt";
      dayState.scoreDelta -= config.rice.burntScorePenalty;
      dayState.mood = "burnt";
      resetCombo();
      return { ok: true, status: "burnt", minutes: 0, energyGain: 0 };
    }

    advanceMinutes(activeMin, "Collect rice");
    dayState.rice.status = "collected";
    adjustEnergy(config.rice.collectEnergyGain);
    dayState.scoreDelta += config.rice.collectScore;
    dayState.completedTasks.tiffin = { modeId: "proper", proper: true, minutes: (dayState.completedTasks.tiffin?.minutes ?? 0) + activeMin };
    dayState.mood = "happy";
    bumpCombo();
    addTag("pressure_cooker_pro");
    pushLog("PERFECT! Steaming hot rice packed!", "good");
    return { ok: true, status: "collected", minutes: activeMin, energyGain: config.rice.collectEnergyGain };
  }

  function fillWater() {
    if (!dayState || !dayState.waterWindow) return { ok: false, reason: "No water window today" };
    syncTimedStates();
    const ww = dayState.waterWindow;
    if (ww.status === "filled") return { ok: false, reason: "Bucket already full" };
    if (ww.status === "waiting") return { ok: false, reason: `Water starts at ${formatTime(ww.windowStartMin)}` };
    if (ww.status === "missed") return { ok: false, reason: "Water supply already stopped" };

    const mins = scaleTaskMinutes(ww.fillMinutes, dayState.energy, getEffectiveConfig());
    advanceMinutes(mins, "Fill water bucket");
    adjustEnergy(ww.energyDelta ?? 0);
    dayState.scoreDelta += ww.scoreDelta ?? 0;
    ww.status = "filled";
    addTag(ww.successTag);
    dayState.mood = "happy";
    bumpCombo();
    dayState.actionsTaken += 1;
    pushLog(ww.successText, "good");
    const triggeredEvent = checkRoomTriggers();
    return { ok: true, message: ww.successText, minutes: mins, triggeredEvent };
  }

  function inspectClue() {
    if (!dayState) return { ok: false, reason: "No active day" };
    if (!dayState.clueId) return { ok: false, reason: "No clue today" };
    if (dayState.clueCollected) return { ok: false, reason: "Clue already inspected" };
    const clue = clues[dayState.clueId];
    const mins = scaleTaskMinutes(clue.inspectMinutes ?? config.clueInspectMinutes, dayState.energy, getEffectiveConfig());
    advanceMinutes(mins, "Inspecting clue");
    dayState.clueCollected = true;
    dayState.actionsTaken += 1;
    bumpCombo();
    if (!judgeMode && !save.cluesFound.includes(clue.id)) {
      save.cluesFound.push(clue.id);
    }
    dayState.cluesFoundSnapshot = judgeMode
      ? Math.min(totalClues, save.cluesFound.length + 1)
      : save.cluesFound.length;
    dayState.mood = "smug";
    pushLog(`CLUE FOUND: ${clue.title}!`, "good");
    return { ok: true, clue, minutes: mins };
  }

  function chooseEventOption(eventId, choiceId) {
    if (!dayState || !dayState.activeEvent || dayState.activeEvent.id !== eventId) {
      return { ok: false, reason: "No matching active event" };
    }
    const choice = dayState.activeEvent.choices.find((c) => c.id === choiceId);
    if (!choice) return { ok: false, reason: `Unknown choice: ${choiceId}` };

    const cost = choice.cost ?? 0;
    if (cost > 0 && !spendCoins(cost)) {
      return { ok: false, reason: `Need ₹${cost} coins (have ₹${save.coins})` };
    }

    const mins = choice.minutes ?? 0;
    advanceMinutes(mins, dayState.activeEvent.title);
    adjustEnergy(choice.energyDelta ?? 0);
    dayState.scoreDelta += choice.scoreDelta ?? 0;
    addTag(choice.tag);
    pushLog(choice.resultText, (choice.scoreDelta ?? 0) >= 0 ? "good" : "warn");

    const prevPhase = dayState.phase;
    const resultText = choice.resultText;
    dayState.activeEvent = null;

    if (prevPhase === "travel_event") {
      if (dayState.travelEventsQueue.length > 0) {
        const nextEv = dayState.travelEventsQueue.shift();
        dayState.activeEvent = nextEv;
        return { ok: true, resultText, nextEvent: nextEv };
      }
      return finalizeArrival();
    }

    return { ok: true, resultText, nextEvent: null };
  }

  function getTravelOptions() {
    return config.travelOptions.map((opt) => {
      const unlocked = !opt.requiresOwned || save.inventory.includes(opt.requiresOwned);
      const affordable = save.coins >= opt.cost;
      return {
        ...opt,
        unlocked,
        affordable,
        selectable: unlocked && affordable,
      };
    });
  }

  function selectTravel(travelId) {
    if (!dayState) return { ok: false, reason: "No active day" };
    if (dayState.activeEvent) return { ok: false, reason: "Resolve active event first" };

    const opt = config.travelOptions.find((t) => t.id === travelId);
    if (!opt) return { ok: false, reason: `Unknown travel option: ${travelId}` };
    if (opt.requiresOwned && !save.inventory.includes(opt.requiresOwned)) {
      return { ok: false, reason: `${opt.name} is not owned yet` };
    }
    if (opt.cost > 0 && !spendCoins(opt.cost)) {
      return { ok: false, reason: `Not enough coins for ${opt.name} (need ₹${opt.cost})` };
    }

    dayState.travelChoiceId = opt.id;
    const travelMins = scaleTaskMinutes(opt.minutes, dayState.energy, getEffectiveConfig());
    advanceMinutes(travelMins, `Travel (${opt.name})`);
    adjustEnergy(opt.energyDelta ?? 0);

    if (dayState.forgotId && !dayState.idPenaltyApplied) {
      dayState.idPenaltyApplied = true;
      advanceMinutes(config.penalties.idForgetBacktrackMin, "Forgot ID card gate delay");
      dayState.scoreDelta -= config.penalties.idForgetScorePenalty;
      pushLog(`Gate guard stopped you without ID! +${config.penalties.idForgetBacktrackMin}m delay.`, "bad");
    }

    const round = getRound(dayState.dayIndex);
    const queue = [];

    if (dayState.pendingTravelCrisis && !dayState.pendingTravelCrisis.done) {
      dayState.pendingTravelCrisis.done = true;
      queue.push({
        id: "travel_crisis",
        icon: dayState.pendingTravelCrisis.icon,
        title: dayState.pendingTravelCrisis.title,
        speaker: dayState.pendingTravelCrisis.speaker,
        speakerMood: dayState.pendingTravelCrisis.speakerMood,
        text: dayState.pendingTravelCrisis.text,
        choices: dayState.pendingTravelCrisis.choices,
      });
    }

    for (const spec of round.travelEvents || []) {
      if (rng.chance(spec.chance ?? 1)) {
        const ev = events[spec.eventId];
        if (ev) queue.push(ev);
      }
    }

    dayState.travelEventsQueue = queue;
    if (queue.length > 0) {
      dayState.phase = "travel_event";
      dayState.activeEvent = queue.shift();
      return { ok: true, travel: opt, minutes: travelMins, nextEvent: dayState.activeEvent, phase: "travel_event" };
    }

    if (round.hasFinale) {
      dayState.phase = "accusation";
      return { ok: true, travel: opt, minutes: travelMins, phase: "accusation" };
    }

    return finalizeArrival();
  }

  function submitAccusation(suspectId) {
    if (!dayState) return { ok: false, reason: "No active day" };
    const suspect = suspects.find((s) => s.id === suspectId);
    if (!suspect) return { ok: false, reason: "Unknown suspect" };
    dayState.accusedSuspectId = suspect.id;
    dayState.accusedCulprit = Boolean(suspect.isCulprit);
    dayState.gateRevealed = true;
    return finalizeArrival();
  }

  function triggerSecretEnding() {
    if (!dayState) return { ok: false, reason: "No active day" };
    const round = getRound(dayState.dayIndex);
    if (!round.hasCalendarSecret) {
      return { ok: false, reason: "Nothing special about today's calendar" };
    }
    dayState.secretEnding = true;
    dayState.arrivalMin = dayState.clockMin;
    dayState.mood = "happy";
    addTag("legend");
    if (!judgeMode) save.secretEndingUnlocked = true;
    return finalizeArrival();
  }

  function finalizeArrival() {
    if (!dayState) return { ok: false, reason: "No active day" };
    const round = getRound(dayState.dayIndex);
    if (dayState.arrivalMin === null) dayState.arrivalMin = dayState.clockMin;

    const report = calculateReport({
      dayState,
      round,
      config,
      titles,
      totalClues,
    });

    if (!dayState.rewardsGranted) {
      dayState.rewardsGranted = true;
      if (!judgeMode) {
        save.coins += report.coinsEarned;
        save.attendancePct = report.attendanceAfter;
        save.nextDayPenalties = { ...dayState.nextDayPenaltiesEarned };
        save.bestScore = Math.max(save.bestScore, report.score);
        const prevMedal = save.completedDays[round.id]?.medal;
        const medalRank = { none: 0, bronze: 1, silver: 2, gold: 3 };
        const bestMedal =
          (medalRank[report.medal.id] ?? 0) >= (medalRank[prevMedal] ?? 0)
            ? report.medal.id
            : prevMedal;
        save.completedDays[round.id] = {
          onTime: report.onTime,
          score: Math.max(save.completedDays[round.id]?.score ?? 0, report.score),
          title: report.title.name,
          arrivalLabel: report.arrivalLabel,
          medal: bestMedal,
        };
        if (dayState.dailyDateKey && save.lastDailyDate !== dayState.dailyDateKey) {
          save.dailyStreak = (save.dailyStreak ?? 0) + 1;
          save.lastDailyDate = dayState.dailyDateKey;
        }
        if (round.hasFinale) {
          save.finaleCompleted = true;
        }
        const nextIdx = Math.min(rounds.length - 1, dayState.dayIndex + 1);
        if (nextIdx > save.highestUnlockedDay) save.highestUnlockedDay = nextIdx;
        if (nextIdx > save.currentDayIndex) save.currentDayIndex = nextIdx;
      }
    }

    dayState.report = report;
    dayState.phase = "report";
    return { ok: true, report, phase: "report" };
  }

  function applyTravelDodge(saveMinutes = 2) {
    if (!dayState || dayState.travelDodged) return { ok: false, reason: "Already dodged" };
    const shaved = Math.max(0, Math.round(saveMinutes));
    dayState.travelDodged = true;
    dayState.clockMin = Math.max(config.startTimeMin, dayState.clockMin - shaved);
    if (dayState.arrivalMin !== null) {
      dayState.arrivalMin = Math.max(config.startTimeMin, dayState.arrivalMin - shaved);
    }
    dayState.scoreDelta += 15;
    bumpCombo();
    pushLog(`CLUTCH DODGE! Saved ${shaved} minutes on the street!`, "good");
    // Refresh report & rewards delta atomically if travel already finalized
    if (dayState.phase === "report" || dayState.rewardsGranted) {
      const prevCoins = dayState.report?.coinsEarned ?? 0;
      const round = getRound(dayState.dayIndex);
      const nextReport = calculateReport({ dayState, round, config, titles, totalClues });
      if (dayState.rewardsGranted && !judgeMode) {
        save.coins += nextReport.coinsEarned - prevCoins;
        save.attendancePct = nextReport.attendanceAfter;
        save.bestScore = Math.max(save.bestScore, nextReport.score);
        save.completedDays[round.id] = {
          onTime: nextReport.onTime,
          score: Math.max(save.completedDays[round.id]?.score ?? 0, nextReport.score),
          title: nextReport.title.name,
          arrivalLabel: nextReport.arrivalLabel,
          medal: nextReport.medal.id,
        };
      }
      dayState.report = nextReport;
    }
    return { ok: true, savedMinutes: shaved, clockMin: dayState.clockMin };
  }

  function applyCommuteBonus({ savedMinutes = 0, hits = 0, boosts = 0 } = {}) {
    if (!dayState) return { ok: false, reason: "No active day" };
    if (dayState.commuteApplied) return { ok: false, reason: "Commute bonus already applied" };
    dayState.commuteApplied = true;
    const shaved = Math.max(0, Math.min(6, Math.round(savedMinutes)));
    if (shaved > 0) {
      dayState.travelDodged = true;
      dayState.clockMin = Math.max(config.startTimeMin, dayState.clockMin - shaved);
      if (dayState.arrivalMin !== null) {
        dayState.arrivalMin = Math.max(config.startTimeMin, dayState.arrivalMin - shaved);
      }
      dayState.scoreDelta += shaved * 8 + boosts * 5;
      bumpCombo();
      pushLog(`SMOOTH COMMUTE! Shaved ${shaved}m off your arrival!`, "good");
    } else if (hits >= 3) {
      dayState.scoreDelta -= 8;
      pushLog(`Bumpy ride (${hits} bumps) — still made it!`, "warn");
    }

    if (dayState.phase === "report" || dayState.rewardsGranted) {
      const prevCoins = dayState.report?.coinsEarned ?? 0;
      const round = getRound(dayState.dayIndex);
      const nextReport = calculateReport({ dayState, round, config, titles, totalClues });
      if (dayState.rewardsGranted && !judgeMode) {
        save.coins += nextReport.coinsEarned - prevCoins;
        save.attendancePct = nextReport.attendanceAfter;
        save.bestScore = Math.max(save.bestScore, nextReport.score);
        save.completedDays[round.id] = {
          onTime: nextReport.onTime,
          score: Math.max(save.completedDays[round.id]?.score ?? 0, nextReport.score),
          title: nextReport.title.name,
          arrivalLabel: nextReport.arrivalLabel,
          medal: nextReport.medal.id,
        };
      }
      dayState.report = nextReport;
    }
    return { ok: true, savedMinutes: shaved, hits, boosts, clockMin: dayState.clockMin };
  }

  function buyShopItem(itemId) {
    const item = config.shopItems.find((i) => i.id === itemId);
    if (!item) return { ok: false, reason: `Unknown shop item: ${itemId}` };
    if (save.inventory.includes(itemId)) return { ok: false, reason: `${item.name} already owned` };
    if (!spendCoins(item.price)) {
      return { ok: false, reason: `Need ₹${item.price} coins (have ₹${save.coins})` };
    }
    save.inventory.push(itemId);
    return { ok: true, item, coinsLeft: save.coins };
  }

  function getSnapshot() {
    return {
      save: JSON.parse(JSON.stringify(save)),
      day: dayState ? JSON.parse(JSON.stringify(dayState)) : null,
      round: dayState ? getRound(dayState.dayIndex) : null,
      urgent: dayState ? isUrgentWindow(dayState.clockMin, config.classTimeMin, config.urgentWindowMin) : false,
      onTimePreview: dayState ? isOnTime(dayState.clockMin, config.classTimeMin) : true,
      clockLabel: dayState ? formatTime(dayState.clockMin) : formatTime(config.startTimeMin),
      travelOptions: getTravelOptions(),
    };
  }

  return {
    startDay,
    applyNightPrep,
    setGuessArrival,
    resolveSnooze,
    tickIdle,
    performTask,
    collectRice,
    fillWater,
    inspectClue,
    chooseEventOption,
    selectTravel,
    submitAccusation,
    triggerSecretEnding,
    applyTravelDodge,
    applyCommuteBonus,
    buyShopItem,
    getTravelOptions,
    getSnapshot,
    getSeed: () => String(seed),
    getSave: () => JSON.parse(JSON.stringify(save)),
    markTutorialSeen: () => {
      save.tutorialSeen = true;
    },
    setMuted: (muted) => {
      save.muted = Boolean(muted);
    },
    getNextDayIndex: () => Math.min(rounds.length - 1, (dayState?.dayIndex ?? 0) + 1),
  };
}

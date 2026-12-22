import { formatTime, isOnTime } from "./clock.js";

export function findBiggestTimeWaster(timeBuckets) {
  const entries = Object.entries(timeBuckets || {}).filter(([, mins]) => mins > 0);
  if (entries.length === 0) {
    return { label: "Zero wasted minutes!", minutes: 0 };
  }
  // Commute time is required to reach campus — exclude Travel from "time waster"
  // when avoidable buckets (idle, chores, delays, snooze, events) exist.
  const nonTravel = entries.filter(([label]) => !label.startsWith("Travel ("));
  const pool = nonTravel.length > 0 ? nonTravel : entries;
  pool.sort((a, b) => b[1] - a[1]);
  const [label, minutes] = pool[0];
  return { label, minutes: Math.round(minutes) };
}

export function pickEarnedTitle(context, titles) {
  const sorted = [...titles].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  return sorted.find((t) => t.match(context)) ?? sorted[sorted.length - 1];
}

export function computeMedal({ onTime, clueCollected, bonusAchieved, secretEnding }) {
  if (secretEnding || (onTime && clueCollected && bonusAchieved)) {
    return { id: "gold", icon: "🥇", label: "GOLD" };
  }
  if (onTime && (clueCollected || bonusAchieved)) {
    return { id: "silver", icon: "🥈", label: "SILVER" };
  }
  if (onTime) {
    return { id: "bronze", icon: "🥉", label: "BRONZE" };
  }
  return { id: "none", icon: "⏰", label: "LATE" };
}

export function buildEmojiStrip(dayState, config) {
  const parts = [];
  if (dayState.secretEnding) return "📅😴👑";
  if (dayState.snooze) parts.push(dayState.snoozeCount > 0 ? "⏰💤" : "⏰💥");
  const rStatus = dayState.rice?.status;
  if (rStatus === "collected") parts.push("🍚✅");
  else if (rStatus === "burnt") parts.push("🍚🔥");
  else if (dayState.completedTasks?.tiffin?.modeId === "rushed") parts.push("🍞");
  const freshen = dayState.completedTasks?.freshen;
  if (freshen?.proper) parts.push("🚿✅");
  else if (freshen?.modeId === "rushed") parts.push("🚿⚡");
  else if (freshen?.modeId === "skip") parts.push("🚿❌");
  parts.push(dayState.clueCollected ? "🔍✅" : "🔍⬜");
  if (dayState.forgotId) parts.push("🪪❌");
  const tr = (config.travelOptions || []).find((t) => t.id === dayState.travelChoiceId);
  if (tr) parts.push(tr.icon);
  if (dayState.travelDodged) parts.push("💨");
  return parts.join(" ");
}

export function calculateReport({ dayState, round, config, titles, totalClues }) {
  const onTime = dayState.secretEnding ? true : isOnTime(dayState.arrivalMin, config.classTimeMin);
  const lateMin = onTime ? 0 : Math.max(0, dayState.arrivalMin - config.classTimeMin);
  const guessDiffMin = dayState.guessArrivalMin === null ? null : Math.abs(dayState.arrivalMin - dayState.guessArrivalMin);

  const properChoreCount = Object.values(dayState.completedTasks).filter((t) => t.proper).length;
  const properChoreCoins = properChoreCount * config.rewards.properChoreCoins;
  const onTimeCoins = dayState.secretEnding
    ? config.rewards.onTimeCoins
    : onTime
      ? config.rewards.onTimeCoins
      : config.rewards.lateConsolationCoins;
  const clueCoins = dayState.clueCollected ? config.rewards.clueBonusCoins : 0;
  const guessCoins =
    !dayState.secretEnding && onTime && guessDiffMin !== null && guessDiffMin <= config.rewards.guessToleranceMin
      ? config.rewards.perfectGuessBonusCoins
      : 0;

  const comboCoins = Math.min(
    config.combo?.maxStreakCoins ?? 25,
    (dayState.maxComboStreak ?? 0) * (config.combo?.bonusCoinsPerStreak ?? 5)
  );

  let bonusObjectiveResult = null;
  let bonusCoins = 0;
  if (round.bonusObjective && typeof round.bonusObjective.check === "function") {
    const achieved = Boolean(round.bonusObjective.check(dayState));
    bonusCoins = achieved ? round.bonusObjective.rewardCoins ?? 0 : 0;
    bonusObjectiveResult = {
      id: round.bonusObjective.id,
      label: round.bonusObjective.label,
      rewardCoins: round.bonusObjective.rewardCoins ?? 0,
      achieved,
    };
  }

  const coinsEarned = onTimeCoins + properChoreCoins + clueCoins + guessCoins + comboCoins + bonusCoins;

  let score = dayState.scoreDelta;
  if (dayState.secretEnding) {
    score = config.scoring.secretEndingScore;
  } else {
    score += properChoreCount * config.scoring.properChoreBonus;
    score += (dayState.maxComboStreak ?? 0) * (config.combo?.scorePerStreak ?? 8);
    score += onTime
      ? config.scoring.onTimeBonus
      : -config.scoring.lateBasePenalty - Math.min(config.scoring.lateMaxPenalty, lateMin * config.scoring.latePerMinPenalty);
    if (dayState.clueCollected) score += config.scoring.clueBonus;
    if (guessDiffMin !== null) {
      if (guessDiffMin <= config.rewards.guessToleranceMin) {
        score += config.scoring.exactGuessBonus;
      } else if (guessDiffMin <= config.rewards.closeGuessToleranceMin) {
        score += config.scoring.closeGuessBonus;
      }
    }
    if (dayState.accusedCulprit) score += config.scoring.correctAccusationBonus;
    score += Math.round(dayState.energy * config.scoring.energyFactor);
    score = Math.max(0, Math.round(score));
  }

  const titleCtx = {
    onTime,
    lateMin,
    guessDiffMin,
    riceState: dayState.rice.status,
    tags: dayState.tags,
    forgotId: dayState.forgotId,
    snoozeCount: dayState.snoozeCount,
    idleMinutes: dayState.idleMinutes,
    secretEnding: dayState.secretEnding,
    accusedCulprit: dayState.accusedCulprit,
  };
  const title = pickEarnedTitle(titleCtx, titles);
  const biggestTimeWaster = findBiggestTimeWaster(dayState.timeBuckets);
  const totalMinutesSpent = Math.max(
    1,
    Object.values(dayState.timeBuckets || {}).reduce((acc, v) => acc + v, 0)
  );
  const timeBreakdown = Object.entries(dayState.timeBuckets || {})
    .filter(([, mins]) => mins > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, minutes]) => ({
      label,
      minutes: Math.round(minutes),
      pct: Math.round((minutes / totalMinutesSpent) * 100),
    }));
  const coachTip =
    config.coachTips?.[biggestTimeWaster.label] ??
    config.coachTips?.default ??
    "Stack passive chores with active ones to beat 11:00 AM.";

  let stampKey = onTime ? "reached" : "busted";
  if (dayState.secretEnding) stampKey = "legend";
  else if (round.hasFinale && dayState.gateRevealed) stampKey = "gateShut";

  const medal = computeMedal({
    onTime,
    clueCollected: dayState.clueCollected,
    bonusAchieved: Boolean(bonusObjectiveResult?.achieved),
    secretEnding: dayState.secretEnding,
  });
  const emojiStrip = buildEmojiStrip(dayState, config);
  const attCfg = config.attendance ?? { startPct: 76, onTimeDelta: 2, lateDelta: -4, secretDelta: 0, safeThreshold: 75, minPct: 0, maxPct: 100 };
  const attendanceBefore = dayState.attendanceBefore ?? attCfg.startPct;
  const attendanceDelta = dayState.secretEnding ? attCfg.secretDelta : onTime ? attCfg.onTimeDelta : attCfg.lateDelta;
  const attendanceAfter = Math.max(attCfg.minPct, Math.min(attCfg.maxPct, attendanceBefore + attendanceDelta));
  const beatTargetMin = dayState.challengeTargetMin ?? null;
  const beatChallengeResult =
    beatTargetMin !== null
      ? {
          targetMin: beatTargetMin,
          targetLabel: formatTime(beatTargetMin),
          won: dayState.arrivalMin < beatTargetMin || (dayState.arrivalMin === beatTargetMin && onTime),
          diffMin: beatTargetMin - dayState.arrivalMin,
        }
      : null;

  return {
    dayId: round.id,
    dayIndex: dayState.dayIndex,
    dayName: round.dayName,
    roundTitle: round.title,
    lesson: round.lesson,
    onTime,
    lateMin,
    guessArrivalMin: dayState.guessArrivalMin,
    guessLabel: dayState.guessArrivalMin === null ? "No guess" : formatTime(dayState.guessArrivalMin),
    arrivalMin: dayState.arrivalMin,
    arrivalLabel: formatTime(dayState.arrivalMin),
    guessDiffMin,
    properChoreCount,
    coinsEarned,
    coinBreakdown: { onTimeCoins, properChoreCoins, clueCoins, guessCoins, comboCoins, bonusCoins },
    bonusObjective: bonusObjectiveResult,
    maxComboStreak: dayState.maxComboStreak ?? 0,
    score,
    title,
    medal,
    emojiStrip,
    attendanceBefore,
    attendanceAfter,
    attendanceDelta,
    attendanceSafe: attendanceAfter >= attCfg.safeThreshold,
    travelDodged: Boolean(dayState.travelDodged),
    beatChallengeResult,
    biggestTimeWaster,
    timeBreakdown,
    coachTip,
    clueCollected: dayState.clueCollected,
    cluesFoundTotal: dayState.cluesFoundSnapshot,
    totalClues,
    riceStatus: dayState.rice.status,
    forgotId: dayState.forgotId,
    secretEnding: dayState.secretEnding,
    accusedSuspectId: dayState.accusedSuspectId,
    accusedCulprit: dayState.accusedCulprit,
    stampKey,
  };
}

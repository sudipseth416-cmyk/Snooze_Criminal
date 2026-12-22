import { formatTime, isOnTime } from "./clock.js";

export function findBiggestTimeWaster(timeBuckets) {
  const entries = Object.entries(timeBuckets || {}).filter(([, mins]) => mins > 0);
  if (entries.length === 0) {
    return { label: "Zero wasted minutes!", minutes: 0 };
  }
  entries.sort((a, b) => b[1] - a[1]);
  const [label, minutes] = entries[0];
  return { label, minutes: Math.round(minutes) };
}

export function pickEarnedTitle(context, titles) {
  const sorted = [...titles].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  return sorted.find((t) => t.match(context)) ?? sorted[sorted.length - 1];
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
  const coinsEarned = onTimeCoins + properChoreCoins + clueCoins + guessCoins;

  let score = dayState.scoreDelta;
  if (dayState.secretEnding) {
    score = config.scoring.secretEndingScore;
  } else {
    score += properChoreCount * config.scoring.properChoreBonus;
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

  let stampKey = onTime ? "reached" : "busted";
  if (dayState.secretEnding) stampKey = "legend";
  else if (round.hasFinale && dayState.gateRevealed) stampKey = "gateShut";

  return {
    dayId: round.id,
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
    coinBreakdown: { onTimeCoins, properChoreCoins, clueCoins, guessCoins },
    score,
    title,
    biggestTimeWaster,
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

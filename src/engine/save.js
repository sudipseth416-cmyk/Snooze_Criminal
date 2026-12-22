export function createDefaultSave(config) {
  return {
    version: config.version,
    currentDayIndex: 0,
    highestUnlockedDay: 0,
    coins: config.initialCoins,
    inventory: [],
    cluesFound: [],
    nextDayPenalties: {
      searchExtraMin: 0,
      extraCleanMin: 0,
    },
    completedDays: {},
    tutorialSeen: false,
    muted: false,
    secretEndingUnlocked: false,
    finaleCompleted: false,
    bestScore: 0,
    attendancePct: config.attendance?.startPct ?? 76,
    dailyStreak: 0,
    lastDailyDate: null,
  };
}

export function sanitizeSave(raw, config) {
  const fallback = createDefaultSave(config);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;

  return {
    version: config.version,
    currentDayIndex: Number.isInteger(raw.currentDayIndex) && raw.currentDayIndex >= 0 ? raw.currentDayIndex : 0,
    highestUnlockedDay: Number.isInteger(raw.highestUnlockedDay) && raw.highestUnlockedDay >= 0 ? raw.highestUnlockedDay : 0,
    coins: typeof raw.coins === "number" && Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : fallback.coins,
    inventory: Array.isArray(raw.inventory) ? [...new Set(raw.inventory.filter((x) => typeof x === "string"))] : [],
    cluesFound: Array.isArray(raw.cluesFound) ? [...new Set(raw.cluesFound.filter((x) => typeof x === "string"))] : [],
    nextDayPenalties: {
      searchExtraMin: Number.isFinite(raw.nextDayPenalties?.searchExtraMin) && raw.nextDayPenalties.searchExtraMin >= 0 ? raw.nextDayPenalties.searchExtraMin : 0,
      extraCleanMin: Number.isFinite(raw.nextDayPenalties?.extraCleanMin) && raw.nextDayPenalties.extraCleanMin >= 0 ? raw.nextDayPenalties.extraCleanMin : 0,
    },
    completedDays: raw.completedDays && typeof raw.completedDays === "object" && !Array.isArray(raw.completedDays) ? { ...raw.completedDays } : {},
    tutorialSeen: Boolean(raw.tutorialSeen),
    muted: Boolean(raw.muted),
    secretEndingUnlocked: Boolean(raw.secretEndingUnlocked),
    finaleCompleted: Boolean(raw.finaleCompleted),
    bestScore: typeof raw.bestScore === "number" && Number.isFinite(raw.bestScore) && raw.bestScore >= 0 ? Math.round(raw.bestScore) : 0,
    attendancePct:
      typeof raw.attendancePct === "number" && Number.isFinite(raw.attendancePct)
        ? Math.max(0, Math.min(100, Math.round(raw.attendancePct)))
        : fallback.attendancePct,
    dailyStreak:
      Number.isInteger(raw.dailyStreak) && raw.dailyStreak >= 0 ? raw.dailyStreak : 0,
    lastDailyDate: typeof raw.lastDailyDate === "string" ? raw.lastDailyDate : null,
  };
}

export function loadSave(storage, config) {
  try {
    if (!storage || typeof storage.getItem !== "function") {
      return createDefaultSave(config);
    }
    const rawText = storage.getItem(config.storageKey);
    if (!rawText) return createDefaultSave(config);
    const parsed = JSON.parse(rawText);
    return sanitizeSave(parsed, config);
  } catch {
    return createDefaultSave(config);
  }
}

export function persistSave(storage, saveData, config) {
  try {
    if (!storage || typeof storage.setItem !== "function") return false;
    const clean = sanitizeSave(saveData, config);
    storage.setItem(config.storageKey, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage, config) {
  try {
    if (!storage || typeof storage.removeItem !== "function") return false;
    storage.removeItem(config.storageKey);
    return true;
  } catch {
    return false;
  }
}

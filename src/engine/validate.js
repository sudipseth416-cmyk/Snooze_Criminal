export function validateGameData({ config, rounds, events, clues, titles, suspects }) {
  const errors = [];

  if (!config || typeof config !== "object") {
    errors.push("config must be an object");
  } else {
    const reqNums = [
      "startTimeMin",
      "classTimeMin",
      "urgentWindowMin",
      "initialEnergy",
      "maxEnergy",
      "lowEnergyThreshold",
      "lowEnergyTimeMultiplier",
      "initialCoins",
    ];
    for (const key of reqNums) {
      if (typeof config[key] !== "number" || !Number.isFinite(config[key])) {
        errors.push(`config.${key} must be a finite number`);
      }
    }
    if (config.classTimeMin <= config.startTimeMin) {
      errors.push("config.classTimeMin must be greater than config.startTimeMin");
    }
    if (config.lowEnergyTimeMultiplier < 1) {
      errors.push("config.lowEnergyTimeMultiplier must be >= 1");
    }
    if (config.initialCoins < 0) {
      errors.push("config.initialCoins cannot be negative");
    }
    if (!Array.isArray(config.tasks) || config.tasks.length === 0) {
      errors.push("config.tasks must be a non-empty array");
    } else {
      const taskIds = new Set();
      for (const task of config.tasks) {
        if (!task.id || !task.name) {
          errors.push("Each task must have id and name");
        } else if (taskIds.has(task.id)) {
          errors.push(`Duplicate task id: ${task.id}`);
        }
        taskIds.add(task.id);
        if (!Array.isArray(task.modes) || task.modes.length === 0) {
          errors.push(`Task '${task.id}' must define at least one mode`);
        } else {
          for (const mode of task.modes) {
            if (!mode.id || typeof mode.minutes !== "number" || mode.minutes < 0) {
              errors.push(`Task '${task.id}' mode '${mode.id}' has invalid minutes`);
            }
          }
        }
      }
    }
    if (!Array.isArray(config.travelOptions) || config.travelOptions.length === 0) {
      errors.push("config.travelOptions must be a non-empty array");
    } else {
      const hasFreeTravel = config.travelOptions.some(
        (t) => t.cost === 0 && !t.requiresOwned
      );
      if (!hasFreeTravel) {
        errors.push("config.travelOptions must include at least one free unlocked option");
      }
      for (const opt of config.travelOptions) {
        if (typeof opt.minutes !== "number" || opt.minutes <= 0) {
          errors.push(`Travel option '${opt.id}' must have positive minutes`);
        }
        if (typeof opt.cost !== "number" || opt.cost < 0) {
          errors.push(`Travel option '${opt.id}' cannot have negative cost`);
        }
      }
    }
  }

  if (!Array.isArray(rounds) || rounds.length === 0) {
    errors.push("rounds must be a non-empty array");
  } else {
    const roundIds = new Set();
    for (const round of rounds) {
      if (!round.id || !round.dayName || !round.title) {
        errors.push(`Round missing required id/dayName/title`);
      }
      if (roundIds.has(round.id)) {
        errors.push(`Duplicate round id: ${round.id}`);
      }
      roundIds.add(round.id);
      if (round.clueId && clues && !clues[round.clueId]) {
        errors.push(`Round '${round.id}' references missing clue '${round.clueId}'`);
      }
      if (Array.isArray(round.roomEvents) && events) {
        for (const ev of round.roomEvents) {
          if (!events[ev.eventId]) {
            errors.push(`Round '${round.id}' references missing event '${ev.eventId}'`);
          }
        }
      }
      if (Array.isArray(round.travelEvents) && events) {
        for (const ev of round.travelEvents) {
          if (!events[ev.eventId]) {
            errors.push(`Round '${round.id}' references missing travel event '${ev.eventId}'`);
          }
        }
      }
      if (Array.isArray(round.twists)) {
        for (const twist of round.twists) {
          if (twist.type === "travel_crisis") {
            const hasFree = Array.isArray(twist.choices) && twist.choices.some((c) => !c.cost || c.cost === 0);
            if (!hasFree) {
              errors.push(`Round '${round.id}' travel_crisis must offer at least one zero-coin choice`);
            }
          }
        }
      }
    }
  }

  if (!Array.isArray(titles) || titles.length === 0) {
    errors.push("titles must be a non-empty array");
  }

  if (suspects && Array.isArray(suspects)) {
    const culpritCount = suspects.filter((s) => s.isCulprit).length;
    if (culpritCount !== 1) {
      errors.push(`suspects must have exactly 1 culprit (found ${culpritCount})`);
    }
  }

  if (errors.length > 0) {
    const error = new Error(`Invalid game data:\n- ${errors.join("\n- ")}`);
    error.validationErrors = errors;
    throw error;
  }

  return true;
}

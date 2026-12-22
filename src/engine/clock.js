export function formatTime(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours24 = Math.floor(safe / 60) % 24;
  const mins = safe % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function isOnTime(arrivalMin, classTimeMin) {
  return arrivalMin <= classTimeMin;
}

export function isUrgentWindow(clockMin, classTimeMin, urgentWindowMin) {
  return clockMin >= classTimeMin - urgentWindowMin;
}

export function scaleTaskMinutes(baseMinutes, energy, config) {
  if (baseMinutes <= 0) return 0;
  if (energy < config.lowEnergyThreshold) {
    return Math.ceil(baseMinutes * config.lowEnergyTimeMultiplier);
  }
  return baseMinutes;
}

export function getMinutesRemaining(clockMin, classTimeMin) {
  return classTimeMin - clockMin;
}

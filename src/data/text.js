export const UI_TEXT = {
  gameTitle: "Snooze Criminal",
  tagline: "Who is ruining your mornings?",
  startBtn: "PLAY MORNING",
  continueBtn: "CONTINUE",
  selectDayBtn: "SELECT DAY",
  shopBtn: "MOHALLA SHOP",
  tutorialTitle: "Quick Field Briefing",
  tutorialSkip: "SKIP",
  tutorialNext: "GOT IT — LET'S GO!",
  tutorialSteps: [
    {
      icon: "👆",
      title: "Tap the Room",
      body: "Bed, stove, bathroom, desk, dustbin, calendar — tap real objects instead of boring menus.",
    },
    {
      icon: "🍚",
      title: "Multitask the Cooker",
      body: "Rice cooks in 15 min while you do other chores. Collect it within 5 min or it burns!",
    },
    {
      icon: "🔍",
      title: "Spot the Clue",
      body: "Every day hides one clue (3 min to inspect). Solve who keeps sabotaging your mornings.",
    },
  ],
  guessTitle: "Call Your Arrival Time",
  guessSubtitle: "Class starts at 11:00 AM. Beat your own prediction for bonus coins!",
  guessConfirm: "LOCK IN & WAKE UP",
  roomHint: "Tap room objects • Collect rice on time • Leave via Door",
  travelTitle: "Pick Your Ride",
  travelSubtitle: "Class bell rings at 11:00 AM",
  reportStamps: {
    reached: "REACHED!",
    busted: "BUSTED BY THE CLOCK",
    gateShut: "GATE SHUT — SUNDAY!",
    legend: "LEGENDARY NAP",
  },
  shareFallbackHint: "Copied? If blocked, select the text below:",
  secretCalendarTitle: "WAIT A SECOND…",
  secretCalendarNormal: "Marked on the wall — pay attention to the day!",
  secretCalendarSundayText: "The calendar screams: SUNDAY! No classes. Zero alarms needed. Do you want to outsmart the entire plot?",
  secretCalendarSleepBtn: "Go Back to Sleep 😴",
  secretCalendarIgnoreBtn: "Still Panic & Go!",
  nightPrepTitle: "Saturday Night — 11:45 PM",
  nightPrepSubtitle: "Pick up to 3 actions before bed. Every choice shapes Sunday morning!",
  nightPrepDoneBtn: "SLEEP & FACE SUNDAY",
  caseBoardBtn: "CASE BOARD",
  caseBoardTitle: "Snooze Criminal — Case Board",
  caseBoardSubtitle: "Pin every clue from Wed–Sun to expose the 2 AM culprit.",
  accusationTitle: "Case Closed? Accuse the Culprit!",
  accusationSubtitle: "Based on the clues you gathered, who is the Snooze Criminal?",
};

export const GAME_URL = "https://sudipseth416-cmyk.github.io/Snooze_Criminal/";

export const STATUS_LINES = [
  {
    match: (r) => r.secretEnding,
    text: "Checked the calendar, saw SUNDAY, and went right back to sleep. Pure Legend.",
  },
  {
    match: (r) => r.stampKey === "gateShut",
    text: "Rushed all the way to college for an exam… only to find a locked SUNDAY gate.",
  },
  {
    match: (r) => r.riceStatus === "burnt",
    text: "Tried multitasking rice & morning rush. The pressure cooker won Round 1.",
  },
  {
    match: (r) => r.onTime && r.guessDiffMin !== null && r.guessDiffMin <= 5,
    text: "Beat 11:00 AM AND predicted my exact arrival time. Mohalla time wizard!",
  },
  {
    match: (r) => r.onTime && r.forgotId,
    text: "Forgot my ID card, dodged the gate chaos, and still beat the bell!",
  },
  {
    match: (r) => r.onTime,
    text: "Survived the morning chaos and reached campus by 11:00 AM. Feeling unstoppable!",
  },
  {
    match: (r) => r.lateMin >= 20,
    text: "Lost badly to the snooze button today. Tomorrow morning, I want a rematch.",
  },
  {
    match: () => true,
    text: "Missed the 11:00 AM bell by minutes. My late-night self has explaining to do…",
  },
];

export function getMorningStatus(report) {
  const hit = STATUS_LINES.find((s) => s.match(report)) ?? STATUS_LINES[STATUS_LINES.length - 1];
  return hit.text;
}

export function buildChallengeUrl({ dayIndex, seed, targetMin, baseUrl = GAME_URL }) {
  try {
    const u = new URL(baseUrl);
    u.searchParams.set("day", String(dayIndex));
    u.searchParams.set("seed", String(seed));
    if (Number.isFinite(targetMin)) u.searchParams.set("beat", String(Math.round(targetMin)));
    return u.toString();
  } catch {
    return baseUrl;
  }
}

export function formatShareText({
  dayName,
  title,
  guessLabel,
  actualLabel,
  outcome,
  cluesFound,
  totalClues,
  status,
  score,
  coinsEarned,
  emojiStrip,
  medalIcon,
  attendancePct,
  gameUrl = GAME_URL,
}) {
  return [
    `⏰ *Snooze Criminal — ${dayName}* ${medalIcon ? medalIcon : ""}`.trim(),
    `Stamp: *${outcome}*`,
    emojiStrip ? emojiStrip : null,
    status ? `"${status}"` : null,
    `Guess: ${guessLabel} | Real: ${actualLabel}`,
    `Title: ${title} | Score: ${score ?? 0} | +₹${coinsEarned ?? 0}`,
    attendancePct !== undefined ? `🎓 Attendance: ${attendancePct}% | Clues: ${cluesFound}/${totalClues}` : `Clues: ${cluesFound}/${totalClues}`,
    ``,
    `Beat my morning! Play: ${gameUrl}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

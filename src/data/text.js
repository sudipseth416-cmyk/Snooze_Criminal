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
  nightPrepSubtitle: "Pick 2 actions before bed. Every choice shapes Sunday morning!",
  nightPrepDoneBtn: "SLEEP & FACE SUNDAY",
  accusationTitle: "Case Closed? Accuse the Culprit!",
  accusationSubtitle: "Based on the clues you gathered, who is the Snooze Criminal?",
};

export function formatShareText({ dayName, title, guessLabel, actualLabel, outcome, cluesFound, totalClues }) {
  return [
    `⏰ Snooze Criminal — ${dayName}`,
    `Result: ${outcome}`,
    `Guess: ${guessLabel} | Real: ${actualLabel}`,
    `Title: ${title}`,
    `Clues: ${cluesFound}/${totalClues}`,
    `Who is ruining your mornings?`,
  ].join("\n");
}

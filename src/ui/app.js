import { CONFIG } from "../data/config.js";
import { ROUNDS } from "../data/rounds.js";
import { CLUES, EXTRA_EVENTS, NIGHT_PREP_CHOICES, SUSPECTS } from "../data/events.js";
import { TITLES } from "../data/titles.js";
import { UI_TEXT, buildChallengeUrl, formatShareText, getMorningStatus } from "../data/text.js";
import { createGameSession } from "../engine/engine.js";
import { formatTime } from "../engine/clock.js";
import { loadSave, persistSave, clearSave } from "../engine/save.js";
import { createSoundEngine } from "./sound.js";
import { generateReportPosterBlob, triggerDownload } from "./shareCard.js";
import { createCommuteRacer } from "./commuteRacer.js";
import {
  renderCaseBoardSvg,
  renderMiniMapSvg,
  renderPortraitSvg,
  renderRoomSvg,
  renderTitleSkylineSvg,
  renderTravelSceneSvg,
} from "./art.js";

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getSafeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function mountApp(root) {
  const storage = getSafeStorage();
  let saved = loadSave(storage, CONFIG);
  const sound = createSoundEngine(saved.muted);

  let session = null;
  let uiScreen = "title"; // title | tutorial | night_prep | guess | snooze | room | travel_select | travel_anim | accusation | report | shop | judge_select
  let judgeMode = false;
  let tutorialStep = 0;
  let nightPrepSelected = [];
  let guessValue = 650; // 10:50 AM default
  let activeSpotModal = null;
  let calendarOpen = false;
  let clueModal = null;
  let shareFallbackText = null;
  let shareModal = null; // { dataUrl, blob, filename, caption }
  let statusLine = "Tap any glowing object in the room!";
  let toastQueue = [];
  let floatPops = [];
  let snoozePos = { left: 50, top: 42 };
  let snoozeJumps = 0;
  let travelOptionActive = null;
  let travelProgress = 0;
  let actionBusy = false;
  let clockTimer = null;
  let travelTimer = null;
  let commuteRacer = null;
  let pendingTravelNextPhase = null;
  let commuteHud = { remaining: 0, speedKmh: 0, savedMinutes: 0, boostEnergy: 100, hits: 0 };
  let previousRiceStatus = "idle";
  let previousWaterStatus = "waiting";
  let urgentBannerShown = false;
  let activeTravelDodge = null; // { id, icon, label, saveMinutes, dodged }
  let pendingChallenge = null; // { dayIndex, seed, targetMin }
  let activeDailyDateKey = null;
  let returnScreenFromShop = "title";
  let returnScreenFromCaseBoard = "title";
  let lastRenderedScreen = null;
  let lastRoomVisualKey = "";

  // Check URL for "Beat My Morning" challenge link (?day=0&seed=...&beat=644)
  try {
    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get("seed");
    const dayParam = Number(params.get("day"));
    const beatParam = params.get("beat") ? Number(params.get("beat")) : null;
    if (seedParam && Number.isInteger(dayParam) && dayParam >= 0 && dayParam < ROUNDS.length) {
      pendingChallenge = {
        dayIndex: dayParam,
        seed: seedParam.slice(0, 64),
        targetMin: Number.isFinite(beatParam) ? beatParam : null,
      };
    }
  } catch {
    pendingChallenge = null;
  }

  function getTodayIstKey() {
    const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
    return new Date(istMs).toISOString().slice(0, 10);
  }

  function getDailyDayIndex(dateKey) {
    let sum = 0;
    for (let i = 0; i < dateKey.length; i += 1) sum += dateKey.charCodeAt(i);
    return sum % ROUNDS.length;
  }

  function newSeed() {
    return `sc-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  }

  function saveProgress() {
    if (judgeMode || !session) return;
    saved = session.getSave();
    persistSave(storage, saved, CONFIG);
  }

  function addToast(text, kind = "info") {
    const id = `${Date.now()}-${Math.random()}`;
    toastQueue = [...toastQueue.slice(-1), { id, text, kind }];
    updateToastsOnly();
    setTimeout(() => {
      toastQueue = toastQueue.filter((t) => t.id !== id);
      updateToastsOnly();
    }, 2400);
  }

  function updateFloatPopsOnly() {
    const layer = root.querySelector(".float-layer");
    if (!layer) return;
    layer.innerHTML = floatPops
      .map((p) => `<div class="float-pop" style="left:${p.leftPct}%;top:${p.topPct}%">${escapeHtml(p.text)}</div>`)
      .join("");
  }

  function addFloatPop(text, leftPct = 50, topPct = 36) {
    const id = `${Date.now()}-${Math.random()}`;
    floatPops = [...floatPops.slice(-3), { id, text, leftPct, topPct }];
    updateFloatPopsOnly();
    setTimeout(() => {
      floatPops = floatPops.filter((p) => p.id !== id);
      updateFloatPopsOnly();
    }, 950);
  }

  function triggerShake() {
    root.classList.remove("screen-shake");
    void root.offsetWidth;
    root.classList.add("screen-shake");
    setTimeout(() => root.classList.remove("screen-shake"), 340);
  }

  function stopTimers() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
    if (travelTimer) {
      clearInterval(travelTimer);
      travelTimer = null;
    }
    if (commuteRacer) {
      commuteRacer.destroy();
      commuteRacer = null;
    }
  }

  function getRoomVisualKey(snap) {
    const d = snap.day;
    if (!d) return "";
    return [
      d.roundId,
      d.rice?.status,
      d.waterWindow?.status,
      d.deadlineTask?.missed ? "1" : "0",
      d.clueCollected ? "1" : "0",
      d.mood,
      snap.urgent ? "1" : "0",
      Object.keys(d.completedTasks || {}).sort().join(","),
    ].join("|");
  }

  function buildAlertStripHtml(snap) {
    const { day } = snap;
    if (!day) return "";
    const alerts = [];

    if (day.rice.status === "cooking") {
      alerts.push(`<span class="live-chip cooking">🍚 Ready ${escapeHtml(formatTime(day.rice.readyAtMin))}</span>`);
    } else if (day.rice.status === "ready") {
      alerts.push(`<button class="live-chip ready" style="min-height:30px;padding:3px 10px" data-action="collect-rice">🍚 COLLECT! (burns >${escapeHtml(formatTime(day.rice.burnAtMin))})</button>`);
    } else if (day.rice.status === "burnt") {
      alerts.push(`<span class="live-chip burnt">🔥 Rice Burnt!</span>`);
    }

    if (day.waterWindow && day.waterWindow.status !== "filled") {
      if (day.waterWindow.status === "active") {
        alerts.push(`<button class="live-chip water" style="min-height:30px;padding:3px 10px" data-action="fill-water">🚿 FILL BUCKET NOW!</button>`);
      } else if (day.waterWindow.status === "waiting") {
        alerts.push(`<span class="live-chip water">💧 Water ${escapeHtml(formatTime(day.waterWindow.windowStartMin))}–${escapeHtml(formatTime(day.waterWindow.windowEndMin))}</span>`);
      }
    }

    if (day.deadlineTask && !day.deadlineTask.missed && !day.completedTasks[day.deadlineTask.taskId]) {
      alerts.push(`<span class="live-chip deadline">🚛 Van leaves ${escapeHtml(formatTime(day.deadlineTask.deadlineMin))}</span>`);
    }

    if ((day.comboStreak ?? 0) >= 2) {
      alerts.push(`<span class="live-chip combo">🔥 x${day.comboStreak} Flow!</span>`);
    }

    return alerts.join("");
  }

  function updateRoomOnTick() {
    if (!session || uiScreen !== "room") return;
    const snap = session.getSnapshot();
    const day = snap.day;
    if (!day) return;

    const nextKey = getRoomVisualKey(snap);
    if (nextKey !== lastRoomVisualKey) {
      render();
      return;
    }

    // Update digital clock text & urgent class in-place (zero screen blink / DOM rebuild!)
    const clockEl = root.querySelector(".hud-clock");
    if (clockEl) clockEl.textContent = snap.clockLabel;

    const clockWrap = root.querySelector(".hud-clock-wrap");
    if (clockWrap) clockWrap.classList.toggle("urgent", Boolean(snap.urgent));

    // Rotate analog wall clock hands smoothly in-place
    const clockMin = Number.isFinite(day.clockMin) ? day.clockMin : 570;
    const minAngle = ((clockMin % 60) / 60) * 360;
    const hourAngle = (((clockMin / 60) % 12) / 12) * 360;
    const hourHand = root.querySelector("#room-clock-hour");
    const minHand = root.querySelector("#room-clock-min");
    if (hourHand) hourHand.setAttribute("transform", `rotate(${hourAngle.toFixed(1)})`);
    if (minHand) minHand.setAttribute("transform", `rotate(${minAngle.toFixed(1)})`);
    const digital = root.querySelector("#room-clock-digital");
    if (digital) digital.textContent = formatTime(clockMin);

    // Update alert strip only if changed
    const stripEl = root.querySelector(".alert-strip");
    const nextStrip = buildAlertStripHtml(snap);
    if (stripEl && stripEl.innerHTML !== nextStrip) {
      stripEl.innerHTML = nextStrip;
    }
  }

  function ensureClockTimer() {
    if (uiScreen !== "room") {
      if (clockTimer) {
        clearInterval(clockTimer);
        clockTimer = null;
      }
      return;
    }
    if (clockTimer) return;
    clockTimer = setInterval(() => {
      if (
        !session ||
        uiScreen !== "room" ||
        document.hidden ||
        activeSpotModal ||
        calendarOpen ||
        clueModal ||
        session.getSnapshot().day?.activeEvent
      ) {
        return;
      }
      const tick = session.tickIdle(1);
      if (tick.ok) {
        handleLiveAlerts();
        updateRoomOnTick();
      }
    }, CONFIG.realMsPerGameMin);
  }

  function handleLiveAlerts() {
    if (!session) return;
    const snap = session.getSnapshot();
    const day = snap.day;
    if (!day) return;

    sound.setUrgent(snap.urgent);
    if (snap.urgent && !urgentBannerShown) {
      urgentBannerShown = true;
      addToast(CONFIG.reactiveBanners?.urgent15 || "Last 15 minutes! Move fast!", "warn");
    }

    if (day.rice.status !== previousRiceStatus) {
      if (day.rice.status === "ready") {
        sound.sfx.whistle();
        addToast("WHISTLE! Rice ready — tap STOVE before it burns!", "good");
      } else if (day.rice.status === "burnt") {
        sound.sfx.error();
        triggerShake();
        addToast(CONFIG.reactiveBanners?.burntRice || "SMOKE! The rice burnt!", "bad");
      }
      previousRiceStatus = day.rice.status;
    }

    if (day.waterWindow && day.waterWindow.status !== previousWaterStatus) {
      if (day.waterWindow.status === "active") {
        sound.sfx.horn();
        addToast("Water supply ON for 3 minutes! Tap BATH!", "warn");
      } else if (day.waterWindow.status === "missed") {
        sound.sfx.error();
        addToast("Water supply stopped!", "bad");
      }
      previousWaterStatus = day.waterWindow.status;
    }

    if (
      day.deadlineTask &&
      !day.deadlineTask.missed &&
      !day.completedTasks[day.deadlineTask.taskId] &&
      day.clockMin >= day.deadlineTask.hornStartMin &&
      day.clockMin <= day.deadlineTask.deadlineMin &&
      day.clockMin % 3 === 0
    ) {
      sound.sfx.horn();
    }
  }

  function startRound(dayIndex, isJudge = false, opts = {}) {
    stopTimers();
    judgeMode = isJudge;
    activeSpotModal = null;
    calendarOpen = false;
    clueModal = null;
    shareFallbackText = null;
    shareModal = null;
    nightPrepSelected = [];
    snoozeJumps = 0;
    snoozePos = { left: 50, top: 44 };
    previousRiceStatus = "idle";
    previousWaterStatus = "waiting";
    urgentBannerShown = false;
    activeTravelDodge = null;
    activeDailyDateKey = opts.dailyDateKey ?? null;

    session = createGameSession({
      seed: opts.seed ?? newSeed(),
      config: CONFIG,
      rounds: ROUNDS,
      events: EXTRA_EVENTS,
      clues: CLUES,
      titles: TITLES,
      suspects: SUSPECTS,
      nightPrepChoices: NIGHT_PREP_CHOICES,
      saveData: saved,
      judgeMode: isJudge,
      dailyDateKey: activeDailyDateKey,
      challengeTargetMin: opts.challengeTargetMin ?? null,
    });

    const day = session.startDay(dayIndex);
    sound.unlock();
    sound.startMusic();
    sound.setUrgent(false);
    guessValue = 650;
    statusLine = ROUNDS[dayIndex].tagline;

    if (day.phase === "night_prep") {
      uiScreen = "night_prep";
    } else if (!isJudge && !saved.tutorialSeen && dayIndex === 0) {
      tutorialStep = 0;
      uiScreen = "tutorial";
    } else {
      uiScreen = "guess";
    }
    render();
  }

  function updateToastsOnly() {
    const layer = root.querySelector(".toast-layer");
    if (!layer) return;
    layer.innerHTML = toastQueue
      .map((t) => `<div class="toast ${t.kind}">${escapeHtml(t.text)}</div>`)
      .join("");
  }

  function renderHud(snap) {
    const day = snap.day;
    const energy = day ? day.energy : CONFIG.initialEnergy;
    const energyColor =
      energy < 30 ? "#ff3b5c" : energy < 60 ? "#ffd95a" : "#34d399";
    const coins = snap.save.coins;
    const clueCount = judgeMode ? day?.cluesFoundSnapshot ?? 0 : snap.save.cluesFound.length;

    return `
      <header class="hud">
        <div class="hud-clock-wrap ${snap.urgent ? "urgent" : ""}">
          <span class="hud-day-label">${escapeHtml(snap.round?.shortDay || "DAY")} • ${escapeHtml(snap.round?.missionCode || "")}</span>
          <span class="hud-clock">${escapeHtml(snap.clockLabel)}</span>
        </div>

        <div class="hud-meters">
          <div class="energy-row">
            <span style="font-size:0.8rem" aria-hidden="true">⚡</span>
            <div class="energy-track" role="progressbar" aria-valuenow="${energy}" aria-valuemin="0" aria-valuemax="100">
              <div class="energy-fill" style="width:${energy}%;background:${energyColor}"></div>
            </div>
            <span style="font-size:0.74rem;font-weight:800;min-width:26px;text-align:right">${energy}</span>
          </div>
          <div class="hud-meta-row">
            <span class="coin-pill">🪙 ₹${coins}</span>
            <span class="clue-pill">🔍 ${clueCount}/${Object.keys(CLUES).length}</span>
          </div>
        </div>

        <div class="hud-right">
          <div class="minimap-box">${renderMiniMapSvg(uiScreen, uiScreen === "travel_anim" ? travelProgress : 0)}</div>
          <button class="icon-btn" data-action="toggle-mute" aria-label="${sound.isMuted() ? "Unmute sound" : "Mute sound"}">
            ${sound.isMuted() ? "🔇" : "🔊"}
          </button>
        </div>
      </header>`;
  }

  function renderTitleScreen() {
    const hasProgress = saved.highestUnlockedDay > 0 || saved.cluesFound.length > 0 || saved.coins !== CONFIG.initialCoins;
    const continueDay = Math.min(ROUNDS.length - 1, saved.currentDayIndex);

    return `
      <section class="screen title-screen">
        ${renderTitleSkylineSvg()}
        <div class="title-topbar">
          <span class="title-badge">Neon Mohalla Edition</span>
          <button class="icon-btn" data-action="toggle-mute" aria-label="${sound.isMuted() ? "Unmute sound" : "Mute sound"}">
            ${sound.isMuted() ? "🔇" : "🔊"}
          </button>
        </div>

        <div class="title-hero">
          <h1 class="title-logo">Snooze<br/>Criminal</h1>
          <div class="title-tagline">${escapeHtml(UI_TEXT.tagline)}</div>
        </div>

        <div class="title-spacer" aria-hidden="true"></div>

        <div class="title-dock">
          ${
            pendingChallenge
              ? `<button class="challenge-banner" data-action="accept-challenge" style="width:100%">
                  ⚔ CHALLENGE: ${pendingChallenge.targetMin ? `Beat ${escapeHtml(formatTime(pendingChallenge.targetMin))}` : `Same Morning`} (${escapeHtml(ROUNDS[pendingChallenge.dayIndex].dayName)}) — TAP!
                 </button>`
              : ""
          }
          <div class="title-stats-row">
            <span class="stat-chip">🪙 ₹${saved.coins}</span>
            <span class="stat-chip ${saved.attendancePct < (CONFIG.attendance?.safeThreshold ?? 75) ? "risk-text" : "safe-text"}">🎓 ${saved.attendancePct ?? 76}%</span>
            <span class="stat-chip">🔍 ${saved.cluesFound.length}/${Object.keys(CLUES).length}</span>
            ${(saved.dailyStreak ?? 0) > 0 ? `<span class="stat-chip" style="color:var(--sunset-gold)">🔥 ${saved.dailyStreak}d</span>` : `<span class="stat-chip">🏆 ${saved.bestScore}</span>`}
          </div>

          <div class="season-dots" aria-label="Campaign days progress">
            ${ROUNDS.map((r, i) => {
              const info = saved.completedDays[r.id];
              const isDone = Boolean(info);
              const isCurrent = i === continueDay && !isDone;
              const medalIcon = info?.medal === "gold" ? "🥇" : info?.medal === "silver" ? "🥈" : info?.medal === "bronze" ? "🥉" : isDone ? "✓" : r.dateLabel;
              const medalCls = info?.medal && info.medal !== "none" ? `medal-${info.medal}` : isDone ? "done" : isCurrent ? "current" : "";
              return `<div class="season-dot ${medalCls}"><span>${r.shortDay}</span><span>${medalIcon}</span></div>`;
            }).join("")}
          </div>

          <div class="title-actions">
            <button class="btn btn-primary" data-action="play-main">
              ${hasProgress ? `▶ ${UI_TEXT.continueBtn} — ${escapeHtml(ROUNDS[continueDay].dayName)}` : `▶ ${UI_TEXT.startBtn}`}
            </button>
            <div class="title-sub-row">
              <button class="btn btn-gold" style="padding:10px 8px;font-size:0.82rem" data-action="play-daily">📅 DAILY ${getTodayIstKey().slice(5)}</button>
              <button class="btn btn-teal" style="padding:10px 8px;font-size:0.82rem" data-action="open-judge">🎯 ${UI_TEXT.selectDayBtn}</button>
            </div>
            <div class="title-sub-row">
              <button class="btn btn-ghost" style="padding:9px 8px;font-size:0.8rem" data-action="open-shop">🛒 Shop</button>
              <button class="btn btn-ghost" style="padding:9px 8px;font-size:0.8rem" data-action="open-case-board">📌 Board (${saved.cluesFound.length}/5)</button>
            </div>
            ${
              hasProgress
                ? `<button class="btn btn-ghost" style="padding:6px 10px;min-height:44px;font-size:0.74rem;opacity:0.82" data-action="reset-save" aria-label="Reset campaign">↺ Reset Campaign</button>`
                : ""
            }
          </div>
        </div>
      </section>`;
  }

  function renderTutorialScreen() {
    const step = UI_TEXT.tutorialSteps[tutorialStep];
    const isLast = tutorialStep >= UI_TEXT.tutorialSteps.length - 1;
    return `
      <section class="screen screen-pad">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="mission-card-badge">${escapeHtml(UI_TEXT.tutorialTitle)} • ${tutorialStep + 1}/${UI_TEXT.tutorialSteps.length}</span>
          <button class="btn btn-ghost" style="padding:8px 12px" data-action="skip-tutorial">${escapeHtml(UI_TEXT.tutorialSkip)}</button>
        </div>
        <div class="panel-box" style="text-align:center;padding:28px 18px;display:flex;flex-direction:column;gap:14px;align-items:center">
          <div style="font-size:4.2rem" aria-hidden="true">${step.icon}</div>
          <h2 class="modal-title" style="font-size:1.5rem">${escapeHtml(step.title)}</h2>
          <p style="margin:0;line-height:1.5;color:var(--cream);font-size:0.98rem">${escapeHtml(step.body)}</p>
        </div>
        <button class="btn btn-primary" data-action="next-tutorial">
          ${isLast ? UI_TEXT.tutorialNext : "NEXT →"}
        </button>
      </section>`;
  }

  function renderNightPrepScreen(snap) {
    return `
      <section class="screen screen-pad">
        <div>
          <span class="mission-card-badge">${escapeHtml(snap.round.missionCode)} • ${escapeHtml(UI_TEXT.nightPrepTitle)}</span>
          <h2 class="modal-title" style="font-size:1.45rem;margin-top:8px">${escapeHtml(snap.round.title)}</h2>
          <p class="modal-sub" style="margin-top:4px">${escapeHtml(UI_TEXT.nightPrepSubtitle)}</p>
        </div>

        <div style="display:flex;justify-content:center">
          <div style="width:88px;height:88px;border-radius:50%;overflow:hidden;border:3px solid var(--sunset-gold)">
            ${renderPortraitSvg("You", "sleepy")}
          </div>
        </div>

        <div class="choice-list">
          ${NIGHT_PREP_CHOICES.map((c) => {
            const selected = nightPrepSelected.includes(c.id);
            return `
              <button class="choice-card ${selected ? "selected" : ""}" data-action="toggle-night-prep" data-id="${c.id}">
                <div class="choice-main">
                  <span class="choice-name">${c.icon} ${escapeHtml(c.label)}</span>
                  <span class="choice-hint">${escapeHtml(c.hint)}</span>
                </div>
                <span class="choice-meta">${selected ? "PICKED ✓" : "TAP"}</span>
              </button>`;
          }).join("")}
        </div>

        <button class="btn btn-primary" data-action="confirm-night-prep" ${nightPrepSelected.length === 0 ? "disabled" : ""}>
          ${escapeHtml(UI_TEXT.nightPrepDoneBtn)} (${nightPrepSelected.length}/3)
        </button>
      </section>`;
  }

  function renderGuessScreen(snap) {
    const round = snap.round;
    const pen = snap.day.carryoverPenalties;
    return `
      <section class="screen screen-pad">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="mission-card-badge">${escapeHtml(round.missionCode)} • ${escapeHtml(round.dayName)}</span>
            <button class="btn btn-ghost" style="padding:6px 12px" data-action="go-title">⌂</button>
          </div>
          <h2 class="modal-title" style="font-size:1.55rem;margin-top:10px">${escapeHtml(round.title)}</h2>
          <p class="modal-sub" style="margin-top:6px;font-size:0.9rem">${escapeHtml(round.tagline)}</p>
          ${round.flashback ? `<div class="flashback-banner" style="margin-top:8px">🎞️ ${escapeHtml(round.flashback)}</div>` : ""}
          ${round.bonusObjective ? `<div class="modal-sub" style="margin-top:6px;color:var(--sunset-gold)"><strong>Bonus (+₹${round.bonusObjective.rewardCoins}):</strong> ${escapeHtml(round.bonusObjective.label)}</div>` : ""}
          ${
            pen.searchExtraMin > 0 || pen.extraCleanMin > 0
              ? `<div class="panel-box" style="margin-top:10px;border-color:var(--danger);font-size:0.8rem">
                  ⚠️ <strong>Yesterday's hangover:</strong>
                  ${pen.searchExtraMin > 0 ? `+${pen.searchExtraMin}m slower bag search ` : ""}
                  ${pen.extraCleanMin > 0 ? `+${pen.extraCleanMin}m extra cleaning` : ""}
                </div>`
              : ""
          }
        </div>

        <div class="panel-box" style="display:flex;flex-direction:column;gap:10px">
          <div style="text-align:center;font-weight:800;font-size:0.92rem">${escapeHtml(UI_TEXT.guessTitle)}</div>
          <div class="guess-display" id="guess-clock-label">${escapeHtml(formatTime(guessValue))}</div>
          <input
            class="big-slider"
            id="guess-slider"
            type="range"
            min="600"
            max="705"
            step="5"
            value="${guessValue}"
            aria-label="Predicted arrival time"
          />
          <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--muted)">
            <span>10:00 AM</span><span>11:00 AM (Class!)</span><span>11:45 AM</span>
          </div>
          <p class="modal-sub" style="text-align:center">${escapeHtml(UI_TEXT.guessSubtitle)}</p>
        </div>

        <button class="btn btn-primary" data-action="lock-guess">${escapeHtml(UI_TEXT.guessConfirm)}</button>
      </section>`;
  }

  function renderSnoozeScreen(snap) {
    const snooze = snap.day.snooze;
    const jumpsLeft = Math.max(0, (snooze.jumps ?? 2) - snoozeJumps);
    return `
      <section class="screen" style="justify-content:space-between;padding-bottom:14px">
        ${renderHud(snap)}
        <div style="padding:12px 16px 0;text-align:center">
          <span class="mission-card-badge">${escapeHtml(snooze.title)}</span>
          <p class="modal-sub" style="margin-top:6px;font-size:0.9rem;color:var(--cream)">${escapeHtml(snooze.prompt)}</p>
        </div>

        <div class="snooze-arena">
          <button
            class="snooze-target"
            data-action="tap-snooze"
            style="left:calc(${snoozePos.left}% - 56px);top:calc(${snoozePos.top}% - 28px)"
          >
            ${jumpsLeft > 0 ? `⏰ STOP! (${jumpsLeft})` : "💥 SMASH!"}
          </button>
        </div>

        <div style="padding:0 16px">
          <button class="btn btn-ghost" style="width:100%" data-action="give-up-snooze">
            😴 Give in & Snooze (+${snooze.snoozePenaltyMin} min)
          </button>
        </div>
      </section>`;
  }

  function renderRoomScreen(snap) {
    const { day, round } = snap;
    const clue = day.clueId ? CLUES[day.clueId] : null;
    const alertHtml = buildAlertStripHtml(snap);
    const done = day.completedTasks;

    return `
      <section class="screen">
        ${renderHud(snap)}
        ${alertHtml ? `<div class="alert-strip">${alertHtml}</div>` : ""}

        <div class="room-stage">
          ${renderRoomSvg({ day, round, clue })}
          <div class="toast-layer">${toastQueue.map((t) => `<div class="toast ${t.kind}">${escapeHtml(t.text)}</div>`).join("")}</div>
          <div class="float-layer" style="position:absolute;inset:0;pointer-events:none">
            ${floatPops.map((p) => `<div class="float-pop" style="left:${p.leftPct}%;top:${p.topPct}%">${escapeHtml(p.text)}</div>`).join("")}
          </div>
        </div>

        <div class="room-bottom-dock">
          <div class="character-strip">
            <div class="mini-portrait">${renderPortraitSvg("You", day.mood)}</div>
            <div class="speech-line">${escapeHtml(statusLine)}</div>
            <button class="icon-btn" style="font-size:0.9rem" data-action="open-case-board" aria-label="Open case board">📌</button>
            ${
              clue && !day.clueCollected
                ? `<button class="btn btn-gold" style="padding:6px 10px;font-size:0.74rem;min-height:44px" data-action="inspect-clue">🔍 Clue</button>`
                : ""
            }
          </div>
          <div class="quick-actions-row">
            <button class="quick-btn ${done.freshen ? "done" : ""}" data-spot-btn="bathroom">🚿 Bath</button>
            <button class="quick-btn ${done.clean ? "done" : ""}" data-spot-btn="bed">🛏️ Room</button>
            <button class="quick-btn ${day.rice.status === "ready" ? "go-door" : done.tiffin ? "done" : ""}" data-spot-btn="stove">🍚 Stove</button>
            <button class="quick-btn ${done.dress ? "done" : ""}" data-spot-btn="desk">🎒 Bag</button>
            <button class="quick-btn ${done.garbage ? "done" : ""}" data-spot-btn="dustbin">🗑️ Bin</button>
            <button class="quick-btn go-door" data-spot-btn="door">🚪 Leave</button>
          </div>
        </div>

        ${renderRoomOverlay(snap)}
      </section>`;
  }

  function renderRoomOverlay(snap) {
    const { day, round } = snap;

    // Forced event popup (Mom's call, missing sock, wet jeans, etc.)
    if (day.activeEvent) {
      const ev = day.activeEvent;
      return `
        <div class="modal-backdrop center">
          <div class="modal-card">
            <div class="modal-header">
              <div class="mini-portrait">${renderPortraitSvg(ev.speaker || "You", ev.speakerMood || "shocked")}</div>
              <div>
                <h3 class="modal-title">${escapeHtml(ev.icon || "⚡")} ${escapeHtml(ev.title)}</h3>
                <p class="modal-sub">${escapeHtml(ev.speaker || "")}</p>
              </div>
            </div>
            <p style="margin:2px 0;font-size:0.9rem;line-height:1.45">${escapeHtml(ev.text)}</p>
            <div class="choice-list">
              ${ev.choices
                .map((c) => {
                  const cost = c.cost ?? 0;
                  const canAfford = snap.save.coins >= cost;
                  return `
                    <button
                      class="choice-card ${canAfford ? "proper" : ""}"
                      data-action="choose-event"
                      data-event-id="${ev.id}"
                      data-choice-id="${c.id}"
                      ${!canAfford ? "disabled" : ""}
                    >
                      <div class="choice-main">
                        <span class="choice-name">${escapeHtml(c.label)}</span>
                        <span class="choice-hint">${escapeHtml(c.hint)}</span>
                      </div>
                      <span class="choice-meta">${cost > 0 ? `₹${cost}` : `${c.minutes ?? 0}m`}</span>
                    </button>`;
                })
                .join("")}
            </div>
          </div>
        </div>`;
    }

    if (clueModal) {
      return `
        <div class="modal-backdrop center">
          <div class="modal-card">
            <div style="font-size:3rem;text-align:center">${clueModal.icon}</div>
            <h3 class="modal-title" style="text-align:center">CLUE FOUND: ${escapeHtml(clueModal.title)}</h3>
            <p style="margin:0;font-size:0.92rem;line-height:1.45;text-align:center">${escapeHtml(clueModal.summary)}</p>
            <p class="modal-sub" style="text-align:center;color:var(--mohalla-teal)">${escapeHtml(clueModal.suspectHint)}</p>
            <button class="btn btn-primary" data-action="close-clue">Save to Case File</button>
          </div>
        </div>`;
    }

    if (calendarOpen) {
      return `
        <div class="modal-backdrop center">
          <div class="modal-card">
            <div style="text-align:center">
              <div style="font-size:3.2rem">📅</div>
              <h3 class="modal-title">${escapeHtml(round.dayName)} — ${escapeHtml(round.dateLabel)}</h3>
            </div>
            ${
              round.hasCalendarSecret
                ? `<p style="margin:0;text-align:center;font-size:0.94rem;line-height:1.45;color:var(--sunset-gold)">${escapeHtml(UI_TEXT.secretCalendarSundayText)}</p>
                   <button class="btn btn-gold" data-action="secret-sleep">${escapeHtml(UI_TEXT.secretCalendarSleepBtn)}</button>
                   <button class="btn btn-ghost" data-action="close-calendar">${escapeHtml(UI_TEXT.secretCalendarIgnoreBtn)}</button>`
                : `<p class="modal-sub" style="text-align:center">${escapeHtml(UI_TEXT.secretCalendarNormal)}</p>
                   <button class="btn btn-teal" data-action="close-calendar">Back to Room</button>`
            }
          </div>
        </div>`;
    }

    if (!activeSpotModal) return "";
    const task = CONFIG.tasks.find((t) => t.spot === activeSpotModal);
    if (!task) return "";
    const clue = day.clueId ? CLUES[day.clueId] : null;
    const clueHere = clue && !day.clueCollected && clue.spot === activeSpotModal;
    const waterActive = activeSpotModal === "bathroom" && day.waterWindow?.status === "active";
    const riceReady = activeSpotModal === "stove" && day.rice.status === "ready";
    const riceCooking = activeSpotModal === "stove" && day.rice.status === "cooking";
    const taskDone = Boolean(day.completedTasks[task.id]);

    return `
      <div class="modal-backdrop" data-action="close-spot-backdrop">
        <div class="modal-card">
          <div class="modal-header" style="justify-content:space-between">
            <div>
              <h3 class="modal-title">${task.icon} ${escapeHtml(task.name)}</h3>
              <p class="modal-sub">${escapeHtml(task.subtitle)}</p>
            </div>
            <button class="icon-btn" data-action="close-spot" aria-label="Close">✕</button>
          </div>

          <div class="choice-list">
            ${
              waterActive
                ? `<button class="choice-card proper" data-action="fill-water">
                    <div class="choice-main">
                      <span class="choice-name">🪣 Fill Water Bucket NOW</span>
                      <span class="choice-hint">Save +6m & +10 energy on Freshen Up!</span>
                    </div>
                    <span class="choice-meta">2m</span>
                  </button>`
                : ""
            }
            ${
              riceReady
                ? `<button class="choice-card proper" data-action="collect-rice">
                    <div class="choice-main">
                      <span class="choice-name">🍚 Collect Hot Rice!</span>
                      <span class="choice-hint">+30 energy & proper chore bonus</span>
                    </div>
                    <span class="choice-meta">1m</span>
                  </button>`
                : riceCooking
                  ? `<div class="panel-box" style="font-size:0.84rem">⏳ Cooker steaming… Ready at <strong>${escapeHtml(formatTime(day.rice.readyAtMin))}</strong>. Burns after <strong>${escapeHtml(formatTime(day.rice.burnAtMin))}</strong>. Do other chores!</div>`
                  : ""
            }
            ${
              !taskDone
                ? task.modes
                    .map(
                      (m) => `
                  <button class="choice-card ${m.proper ? "proper" : ""}" data-action="do-task" data-task-id="${task.id}" data-mode-id="${m.id}">
                    <div class="choice-main">
                      <span class="choice-name">${escapeHtml(m.label)}</span>
                      <span class="choice-hint">${escapeHtml(m.hint)}</span>
                    </div>
                    <span class="choice-meta">${m.minutes}m</span>
                  </button>`
                    )
                    .join("")
                : `<div class="panel-box" style="font-size:0.84rem;color:var(--success)">✓ Done for today!</div>`
            }
            ${
              clueHere
                ? `<button class="choice-card selected" data-action="inspect-clue">
                    <div class="choice-main">
                      <span class="choice-name">🔍 Inspect Clue: ${escapeHtml(clue.shortLabel)}</span>
                      <span class="choice-hint">Adds to your case file + bonus coins</span>
                    </div>
                    <span class="choice-meta">${clue.inspectMinutes}m</span>
                  </button>`
                : ""
            }
          </div>
        </div>
      </div>`;
  }

  function renderTravelSelectScreen(snap) {
    const opts = snap.travelOptions;
    const undone = CONFIG.tasks.filter((t) => !snap.day.completedTasks[t.id]).map((t) => t.name);
    return `
      <section class="screen">
        ${renderHud(snap)}
        <div class="screen-pad">
          <div>
            <span class="mission-card-badge">${escapeHtml(snap.round.missionCode)} • DEPARTURE</span>
            <h2 class="modal-title" style="font-size:1.45rem;margin-top:8px">${escapeHtml(UI_TEXT.travelTitle)}</h2>
            <p class="modal-sub">${escapeHtml(UI_TEXT.travelSubtitle)} • Current time: <strong>${escapeHtml(snap.clockLabel)}</strong></p>
            ${
              undone.length > 0
                ? `<div class="panel-box" style="margin-top:8px;font-size:0.78rem;border-color:var(--sunset-gold)">Skipping: ${escapeHtml(undone.join(", "))}</div>`
                : ""
            }
          </div>

          <div class="choice-list">
            ${opts
              .map((o) => {
                const eta = formatTime(snap.day.clockMin + o.minutes);
                const statusText = !o.unlocked
                  ? `Shop ₹${o.shopPrice}`
                  : !o.affordable
                    ? `Need ₹${o.cost}`
                    : `ETA ${eta}`;
                return `
                  <button
                    class="choice-card ${o.selectable ? "proper" : ""}"
                    data-action="choose-travel"
                    data-travel-id="${o.id}"
                    ${!o.selectable ? "disabled" : ""}
                  >
                    <div class="choice-main">
                      <span class="choice-name">${o.icon} ${escapeHtml(o.name)}</span>
                      <span class="choice-hint">${escapeHtml(o.subtitle)} • ${o.minutes}m</span>
                    </div>
                    <span class="choice-meta">${o.cost > 0 ? `₹${o.cost}<br/>` : "₹0<br/>"}<span style="font-size:0.72rem;color:var(--muted)">${escapeHtml(statusText)}</span></span>
                  </button>`;
              })
              .join("")}
          </div>

          <button class="btn btn-ghost" data-action="back-to-room">← Back to Room</button>
        </div>
      </section>`;
  }

  function renderTravelAnimScreen(snap) {
    const ph = travelOptionActive?.physics || { actionIcon: "⚡", actionLabel: "BOOST" };
    return `
      <section class="screen">
        ${renderHud(snap)}
        <div class="racer-wrap">
          <div class="racer-topbar">
            <div class="racer-stats-group">
              <span>${travelOptionActive?.icon || "🛵"} ${escapeHtml(travelOptionActive?.name || "Ride")}</span>
              <span id="racer-dist" style="color:var(--mohalla-teal)">${commuteHud.remaining}m</span>
              <span id="racer-speed" style="color:var(--sunset-gold)">${commuteHud.speedKmh} km/h</span>
              <span id="racer-saved" style="color:var(--success)">-${commuteHud.savedMinutes}m</span>
            </div>
            <button class="btn btn-ghost" style="padding:4px 10px;min-height:44px;font-size:0.74rem" data-action="skip-racer">Skip →</button>
          </div>

          <div class="racer-canvas-box">
            <canvas id="commute-canvas" class="racer-canvas" aria-label="Interactive commute road"></canvas>
            ${pendingTravelNextPhase === null && snap.day?.activeEvent ? renderRoomOverlay(snap) : ""}
          </div>

          <div class="racer-controls">
            <div class="progress-track" style="height:8px">
              <div class="progress-fill" id="racer-boost-fill" style="width:${commuteHud.boostEnergy}%"></div>
            </div>
            <div class="racer-pad-row">
              <button class="race-pad-btn" data-race-input="left" aria-label="Steer left">◀</button>
              <button class="race-pad-btn" data-race-input="right" aria-label="Steer right">▶</button>
              <div></div>
              <button class="race-pad-btn action" data-race-input="action" aria-label="${escapeHtml(ph.actionLabel)}">
                <span style="font-size:1.15rem">${ph.actionIcon}</span>
                <span>${escapeHtml(ph.actionLabel)}</span>
              </button>
              <button class="race-pad-btn gas" data-race-input="gas" aria-label="Accelerate">
                <span style="font-size:1.1rem">▲</span>
                <span>GAS</span>
              </button>
            </div>
            <div class="racer-hint">Phone: Hold pads • PC: ←/→ or A/D • W gas • Space ${escapeHtml(ph.actionLabel)}</div>
          </div>
        </div>
      </section>`;
  }

  function renderAccusationScreen(snap) {
    return `
      <section class="screen screen-pad">
        <div>
          <span class="mission-card-badge">FINAL VERDICT</span>
          <h2 class="modal-title" style="font-size:1.45rem;margin-top:8px">${escapeHtml(UI_TEXT.accusationTitle)}</h2>
          <p class="modal-sub">${escapeHtml(UI_TEXT.accusationSubtitle)}</p>
          <p class="modal-sub" style="margin-top:6px;color:var(--mohalla-teal)">Clues collected: ${snap.day.cluesFoundSnapshot}/${Object.keys(CLUES).length}</p>
        </div>

        <div style="max-width:260px;margin:0 auto;width:100%">
          ${renderCaseBoardSvg(judgeMode ? Object.keys(CLUES).slice(0, snap.day.cluesFoundSnapshot) : saved.cluesFound, CLUES, false)}
        </div>

        <div class="suspect-grid">
          ${SUSPECTS.map(
            (s) => `
            <button class="suspect-card" data-action="accuse" data-suspect-id="${s.id}">
              <div style="width:58px;height:58px;border-radius:50%;overflow:hidden;border:2px solid var(--sunset-orange)">
                ${renderPortraitSvg(s.name, s.isCulprit ? "smug" : "shocked")}
              </div>
              <strong style="font-size:0.9rem">${escapeHtml(s.name)}</strong>
              <span style="font-size:0.72rem;color:var(--muted);line-height:1.25">${escapeHtml(s.alibi)}</span>
            </button>`
          ).join("")}
        </div>
      </section>`;
  }

  function renderReportScreen(snap) {
    const r = snap.day.report;
    const stampText = UI_TEXT.reportStamps[r.stampKey] || UI_TEXT.reportStamps.reached;
    const isLastDay = snap.day.dayIndex >= ROUNDS.length - 1;
    const statusLineText = getMorningStatus(r);
    const cb = r.coinBreakdown || {};
    const coinParts = [
      cb.onTimeCoins ? `On-time ₹${cb.onTimeCoins}` : null,
      cb.properChoreCoins ? `Chores ₹${cb.properChoreCoins}` : null,
      cb.clueCoins ? `Clue ₹${cb.clueCoins}` : null,
      cb.guessCoins ? `ETA ₹${cb.guessCoins}` : null,
      cb.comboCoins ? `Flow ₹${cb.comboCoins}` : null,
      cb.bonusCoins ? `Bonus ₹${cb.bonusCoins}` : null,
    ].filter(Boolean);

    return `
      <section class="screen">
        ${renderHud(snap)}
        <div class="report-wrap">
          <div class="stamp-banner ${r.stampKey}">${escapeHtml(stampText)} ${r.medal?.id && r.medal.id !== "none" ? r.medal.icon : ""}</div>

          ${
            r.beatChallengeResult
              ? `<div class="challenge-banner" style="border-color:${r.beatChallengeResult.won ? "var(--success)" : "var(--danger)"};color:${r.beatChallengeResult.won ? "#a7f3d0" : "#ffc2cd"}">
                  ${
                    r.beatChallengeResult.won
                      ? `⚔ CHALLENGE WON! Beat target ${escapeHtml(r.beatChallengeResult.targetLabel)}!`
                      : `⚔ Target was ${escapeHtml(r.beatChallengeResult.targetLabel)} — missed by ${Math.abs(r.beatChallengeResult.diffMin)}m. Rematch!`
                  }
                 </div>`
              : ""
          }

          ${r.emojiStrip ? `<div class="emoji-strip" aria-label="Morning summary emojis">${escapeHtml(r.emojiStrip)}</div>` : ""}

          <div class="status-quote-box">
            <div class="tile-label" style="color:var(--mohalla-teal)">Today's Status</div>
            <div class="status-quote-text">"${escapeHtml(statusLineText)}"</div>
          </div>

          <div class="report-title-card">
            <div style="font-size:2.1rem;line-height:1">${r.title.icon}</div>
            <div>
              <div style="font-family:var(--font-display);font-size:1.12rem;font-weight:900;color:var(--sunset-gold)">${escapeHtml(r.title.name)} ${r.medal?.id && r.medal.id !== "none" ? `• ${r.medal.label}` : ""}</div>
              <div class="modal-sub">${escapeHtml(r.title.description)}</div>
            </div>
          </div>

          ${
            snap.round.hasFinale && !r.secretEnding
              ? `<div class="panel-box" style="border-color:var(--sunset-gold)">
                  <strong style="color:var(--sunset-gold)">${escapeHtml(snap.round.finaleReveal.title)}</strong>
                  <p class="modal-sub" style="color:var(--cream);margin-top:4px">${escapeHtml(snap.round.finaleReveal.gateText)}</p>
                  <p class="modal-sub" style="color:var(--mohalla-teal);margin-top:6px">${escapeHtml(snap.round.finaleReveal.culpritReveal)}</p>
                </div>`
              : ""
          }

          <div class="report-grid">
            <div class="report-tile">
              <div class="tile-label">Guessed Time</div>
              <div class="tile-value teal">${escapeHtml(r.guessLabel)}</div>
            </div>
            <div class="report-tile">
              <div class="tile-label">Real Arrival</div>
              <div class="tile-value">${escapeHtml(r.arrivalLabel)}</div>
            </div>
            <div class="report-tile">
              <div class="tile-label">Coins Earned</div>
              <div class="tile-value gold">+₹${r.coinsEarned}</div>
              ${coinParts.length ? `<div class="coin-breakdown-line">${escapeHtml(coinParts.join(" • "))}</div>` : ""}
            </div>
            <div class="report-tile">
              <div class="tile-label">Score & Flow</div>
              <div class="tile-value">${r.score} <span style="font-size:0.78rem;color:var(--sunset-gold)">🔥x${r.maxComboStreak ?? 0}</span></div>
            </div>
          </div>

          <div class="panel-box">
            <div class="tile-label">Time Report • Biggest Time Waster</div>
            <div style="font-weight:900;margin-top:3px">${escapeHtml(r.biggestTimeWaster.label)} (${r.biggestTimeWaster.minutes} min)</div>
            <div class="modal-sub" style="margin-top:3px">
              Lesson: <strong>${escapeHtml(r.lesson)}</strong> • Clues: ${r.cluesFoundTotal}/${r.totalClues}
            </div>
            ${
              r.timeBreakdown?.length
                ? `<div style="margin-top:6px">
                    ${r.timeBreakdown
                      .map(
                        (b) => `
                        <div class="bar-row">
                          <div class="bar-meta"><span>${escapeHtml(b.label)}</span><span>${b.minutes}m (${b.pct}%)</span></div>
                          <div class="bar-track"><div class="bar-fill" style="width:${b.pct}%"></div></div>
                        </div>`
                      )
                      .join("")}
                   </div>`
                : ""
            }
          </div>

          ${
            r.bonusObjective
              ? `<div class="panel-box" style="border-color:${r.bonusObjective.achieved ? "var(--success)" : "rgba(255,255,255,0.18)"}">
                  <div class="tile-label">Daily Bonus Challenge</div>
                  <div style="font-weight:800;margin-top:3px;font-size:0.86rem;color:${r.bonusObjective.achieved ? "var(--success)" : "var(--muted)"}">
                    ${r.bonusObjective.achieved ? `✓ COMPLETED (+₹${r.bonusObjective.rewardCoins})` : `✗ ${escapeHtml(r.bonusObjective.label)}`}
                  </div>
                </div>`
              : ""
          }

          <div class="panel-box">
            <div class="tile-label">Attendance Status</div>
            <div style="font-weight:900;margin-top:3px;font-size:0.95rem" class="${r.attendanceSafe ? "safe-text" : "risk-text"}">
              🎓 ${r.attendanceBefore}% → ${r.attendanceAfter}% (${r.attendanceDelta >= 0 ? `+${r.attendanceDelta}` : r.attendanceDelta}%)
              ${r.attendanceSafe ? " • SAFE ✓" : " • DEBARRED RISK!"}
            </div>
          </div>

          ${r.coachTip ? `<div class="coach-tip-box">💡 <strong>Coach Tip:</strong> ${escapeHtml(r.coachTip)}</div>` : ""}
        </div>

        <footer class="report-footer">
          <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:8px">
            <button class="btn btn-whatsapp" style="padding:10px 10px;font-size:0.88rem" data-action="share-report">🟢 WhatsApp Card</button>
            <button class="btn btn-gold" style="padding:10px 10px;font-size:0.88rem" data-action="open-shop">🛒 Shop</button>
          </div>
          ${
            !isLastDay && !judgeMode
              ? `<button class="btn btn-primary" style="padding:11px 14px" data-action="next-day">▶ NEXT DAY — ${escapeHtml(ROUNDS[snap.day.dayIndex + 1].dayName)}</button>`
              : `<button class="btn btn-primary" style="padding:11px 14px" data-action="retry-day">↻ PLAY ${escapeHtml(r.dayName).toUpperCase()} AGAIN</button>`
          }
          <button class="btn btn-ghost" style="padding:9px 12px" data-action="go-title">⌂ Back to Title</button>
        </footer>

        ${
          shareModal
            ? `<div class="modal-backdrop center" data-action="close-share-backdrop">
                <div class="modal-card">
                  <div class="modal-header" style="justify-content:space-between">
                    <div>
                      <h3 class="modal-title">Share Status Poster</h3>
                      <p class="modal-sub">1080×1350 PNG — ready for WhatsApp & Status!</p>
                    </div>
                    <button class="icon-btn" data-action="close-share" aria-label="Close share modal">✕</button>
                  </div>
                  <img class="poster-preview" src="${shareModal.dataUrl}" alt="Snooze Criminal shareable report poster" />
                  <div class="choice-list">
                    <button class="btn btn-whatsapp" data-action="share-whatsapp-image">🟢 Share Image on WhatsApp</button>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                      <button class="btn btn-gold" style="font-size:0.82rem;padding:10px" data-action="download-poster">⬇ Save PNG</button>
                      <button class="btn btn-teal" style="font-size:0.82rem;padding:10px" data-action="copy-status">📋 Copy Status</button>
                    </div>
                  </div>
                  ${
                    shareFallbackText
                      ? `<textarea class="share-textarea" readonly>${escapeHtml(shareFallbackText)}</textarea>`
                      : ""
                  }
                </div>
              </div>`
            : ""
        }
      </section>`;
  }

  function renderShopScreen() {
    return `
      <section class="screen screen-pad">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="mission-card-badge">MOHALLA GARAGE</span>
            <span class="stat-chip" style="color:var(--sunset-gold)">🪙 ₹${saved.coins}</span>
          </div>
          <h2 class="modal-title" style="font-size:1.5rem;margin-top:10px">Upgrade Your Ride</h2>
          <p class="modal-sub">Owned rides unlock permanently for every morning rush.</p>
        </div>

        <div class="choice-list">
          ${CONFIG.shopItems
            .map((item) => {
              const owned = saved.inventory.includes(item.id);
              const affordable = saved.coins >= item.price;
              return `
                <div class="panel-box" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
                  <div>
                    <div style="font-size:1.05rem;font-weight:900">${item.icon} ${escapeHtml(item.name)}</div>
                    <div class="modal-sub">${escapeHtml(item.perk)}</div>
                    <div style="font-size:0.74rem;color:var(--mohalla-teal);margin-top:2px">${escapeHtml(item.flavor)}</div>
                  </div>
                  <button
                    class="btn ${owned ? "btn-ghost" : "btn-gold"}"
                    style="min-width:96px"
                    data-action="buy-item"
                    data-item-id="${item.id}"
                    ${owned || !affordable ? "disabled" : ""}
                  >
                    ${owned ? "OWNED ✓" : `₹${item.price}`}
                  </button>
                </div>`;
            })
            .join("")}
        </div>

        <button class="btn btn-primary" data-action="close-shop">← Back</button>
      </section>`;
  }

  function renderJudgeSelectScreen() {
    return `
      <section class="screen screen-pad">
        <div>
          <span class="mission-card-badge">JUDGE MODE</span>
          <h2 class="modal-title" style="font-size:1.5rem;margin-top:10px">Jump to Any Day</h2>
          <p class="modal-sub">Plays cleanly without overwriting your main saved campaign.</p>
        </div>

        <div class="day-card-grid">
          ${ROUNDS.map((r, idx) => {
            const done = saved.completedDays[r.id];
            return `
              <button class="day-card ${done ? "done" : ""}" data-action="judge-day" data-day-index="${idx}">
                <div>
                  <div style="font-size:0.7rem;color:var(--sunset-pink);font-weight:800">${escapeHtml(r.missionCode)} • ${escapeHtml(r.dayName)}</div>
                  <div style="font-weight:900;font-size:0.98rem">${escapeHtml(r.title)}</div>
                  <div class="modal-sub">${escapeHtml(r.lesson)}</div>
                </div>
                <span style="font-weight:900;color:var(--sunset-gold)">${
                  done?.medal === "gold" ? "🥇" : done?.medal === "silver" ? "🥈" : done?.medal === "bronze" ? "🥉" : done ? "✓" : "→"
                }</span>
              </button>`;
          }).join("")}
        </div>

        <button class="btn btn-ghost" data-action="go-title">← Back to Title</button>
      </section>`;
  }

  function renderCaseBoardScreen() {
    const clueList = Object.values(CLUES);
    const revealed = Boolean(saved.finaleCompleted || saved.secretEndingUnlocked);
    return `
      <section class="screen screen-pad">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="mission-card-badge">DETECTIVE FILE</span>
            <span class="stat-chip">🔍 ${saved.cluesFound.length}/${clueList.length}</span>
          </div>
          <h2 class="modal-title" style="font-size:1.45rem;margin-top:8px">${escapeHtml(UI_TEXT.caseBoardTitle)}</h2>
          <p class="modal-sub">${escapeHtml(UI_TEXT.caseBoardSubtitle)}</p>
        </div>

        ${renderCaseBoardSvg(saved.cluesFound, CLUES, revealed)}

        <div class="polaroid-list">
          ${clueList
            .map((c) => {
              const found = saved.cluesFound.includes(c.id);
              return `
                <div class="polaroid-card ${found ? "" : "locked"}">
                  <div style="font-size:1.8rem">${found ? c.icon : "🔒"}</div>
                  <div>
                    <div style="font-weight:900;font-size:0.88rem">${found ? escapeHtml(c.title) : `Missing Clue — Day ${c.day}`}</div>
                    <div class="modal-sub">${found ? escapeHtml(c.summary) : "Replay that day and tap the glowing sparkle!"}</div>
                  </div>
                </div>`;
            })
            .join("")}
        </div>

        <button class="btn btn-primary" data-action="close-case-board">← Back</button>
      </section>`;
  }

  function render() {
    let html = "";
    const snap = session ? session.getSnapshot() : { save: saved, day: null, round: null, urgent: false, clockLabel: "9:30 AM", travelOptions: [] };

    if (uiScreen === "title") html = renderTitleScreen();
    else if (uiScreen === "tutorial") html = renderTutorialScreen();
    else if (uiScreen === "night_prep") html = renderNightPrepScreen(snap);
    else if (uiScreen === "guess") html = renderGuessScreen(snap);
    else if (uiScreen === "snooze") html = renderSnoozeScreen(snap);
    else if (uiScreen === "room") html = renderRoomScreen(snap);
    else if (uiScreen === "travel_select") html = renderTravelSelectScreen(snap);
    else if (uiScreen === "travel_anim") html = renderTravelAnimScreen(snap);
    else if (uiScreen === "accusation") html = renderAccusationScreen(snap);
    else if (uiScreen === "report") html = renderReportScreen(snap);
    else if (uiScreen === "shop") html = renderShopScreen();
    else if (uiScreen === "case_board") html = renderCaseBoardScreen();
    else if (uiScreen === "judge_select") html = renderJudgeSelectScreen();

    root.innerHTML = html;
    const screenEl = root.querySelector(".screen");
    if (screenEl && lastRenderedScreen !== uiScreen) {
      screenEl.classList.add("screen-enter");
      lastRenderedScreen = uiScreen;
    }
    if (uiScreen === "room") {
      lastRoomVisualKey = getRoomVisualKey(snap);
    }
    ensureClockTimer();
  }

  function bindRacerControls() {
    const padBtns = root.querySelectorAll("[data-race-input]");
    for (const btn of padBtns) {
      const key = btn.dataset.raceInput;
      const press = (e) => {
        e.preventDefault();
        sound.unlock();
        btn.classList.add("active");
        commuteRacer?.setInput(key, true);
      };
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove("active");
        commuteRacer?.setInput(key, false);
      };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    }
  }

  function finishCommuteRace(stats) {
    if (commuteRacer) {
      commuteRacer.destroy();
      commuteRacer = null;
    }
    if (session && stats) {
      const res = session.applyCommuteBonus({
        savedMinutes: stats.savedMinutes ?? 0,
        hits: stats.hits ?? 0,
        boosts: stats.boosts ?? 0,
      });
      if (res.ok && res.savedMinutes > 0) {
        sound.sfx.bonus();
        addToast(`SMOOTH RIDE! Saved ${res.savedMinutes}m!`, "good");
      }
    }
    const nextPhase = pendingTravelNextPhase;
    pendingTravelNextPhase = null;
    if (nextPhase === "travel_event") {
      render();
    } else if (nextPhase === "accusation") {
      uiScreen = "accusation";
      render();
    } else {
      saveProgress();
      sound.sfx.stamp();
      if (session.getSnapshot().day.report?.onTime) sound.sfx.fanfare();
      uiScreen = "report";
      render();
    }
  }

  function runTravelAnimation(travelOpt, nextPhase) {
    stopTimers();
    travelOptionActive = travelOpt;
    pendingTravelNextPhase = nextPhase;
    commuteHud = {
      remaining: travelOpt?.physics?.distance ?? 1100,
      speedKmh: 0,
      savedMinutes: 0,
      boostEnergy: 100,
      hits: 0,
    };
    uiScreen = "travel_anim";
    render();
    sound.sfx.horn();

    const canvas = root.querySelector("#commute-canvas");
    if (!canvas) {
      finishCommuteRace({ savedMinutes: 0, hits: 0, boosts: 0 });
      return;
    }

    commuteRacer = createCommuteRacer({
      canvas,
      travelOption: travelOpt,
      hazards: CONFIG.commuteHazards || [],
      onEventSfx: (name) => {
        if (sound.sfx[name]) sound.sfx[name]();
      },
      onHudUpdate: (hud) => {
        commuteHud = hud;
        const dEl = root.querySelector("#racer-dist");
        const sEl = root.querySelector("#racer-speed");
        const mEl = root.querySelector("#racer-saved");
        const bEl = root.querySelector("#racer-boost-fill");
        if (dEl) dEl.textContent = `${hud.remaining}m`;
        if (sEl) sEl.textContent = `${hud.speedKmh} km/h`;
        if (mEl) mEl.textContent = `-${hud.savedMinutes}m`;
        if (bEl) bEl.style.width = `${hud.boostEnergy}%`;
      },
      onComplete: finishCommuteRace,
    });
    bindRacerControls();
  }

  function handleSpotClick(spot) {
    if (!session || uiScreen !== "room" || actionBusy) return;
    sound.unlock();
    sound.sfx.tap();
    if (spot === "calendar") {
      calendarOpen = true;
      render();
      return;
    }
    if (spot === "door") {
      uiScreen = "travel_select";
      render();
      return;
    }
    activeSpotModal = spot;
    render();
  }

  root.addEventListener("input", (e) => {
    if (e.target.id === "guess-slider") {
      guessValue = Number(e.target.value);
      const label = root.querySelector("#guess-clock-label");
      if (label) label.textContent = formatTime(guessValue);
    }
  });

  root.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const hotspot = e.target.closest?.("[data-spot]");
    if (hotspot) {
      e.preventDefault();
      handleSpotClick(hotspot.dataset.spot);
    }
  });

  root.addEventListener("click", async (e) => {
    const hotspot = e.target.closest("[data-spot]");
    if (hotspot) {
      handleSpotClick(hotspot.dataset.spot);
      return;
    }
    const spotBtn = e.target.closest("[data-spot-btn]");
    if (spotBtn) {
      handleSpotClick(spotBtn.dataset.spotBtn);
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === "close-spot-backdrop" && e.target !== actionEl) return;
    if (actionBusy && action !== "toggle-mute") return;

    sound.unlock();

    switch (action) {
      case "toggle-mute": {
        const next = !sound.isMuted();
        sound.setMuted(next);
        saved.muted = next;
        if (session) session.setMuted(next);
        persistSave(storage, saved, CONFIG);
        render();
        break;
      }
      case "play-main": {
        sound.sfx.tap();
        startRound(Math.min(ROUNDS.length - 1, saved.currentDayIndex), false);
        break;
      }
      case "play-daily": {
        sound.sfx.combo();
        const key = getTodayIstKey();
        startRound(getDailyDayIndex(key), false, {
          seed: `sc-daily-${key}`,
          dailyDateKey: key,
        });
        break;
      }
      case "accept-challenge": {
        if (!pendingChallenge) return;
        sound.sfx.combo();
        const ch = pendingChallenge;
        pendingChallenge = null;
        startRound(ch.dayIndex, true, {
          seed: ch.seed,
          challengeTargetMin: ch.targetMin,
        });
        break;
      }
      case "skip-racer": {
        if (commuteRacer) {
          commuteRacer.skip();
        } else {
          finishCommuteRace({ savedMinutes: 0, hits: 0, boosts: 0 });
        }
        break;
      }
      case "travel-dodge": {
        if (!activeTravelDodge || activeTravelDodge.dodged || !session) return;
        const res = session.applyTravelDodge(activeTravelDodge.saveMinutes);
        if (res.ok) {
          activeTravelDodge = { ...activeTravelDodge, dodged: true };
          sound.sfx.combo();
          addToast(`CLUTCH DODGE! -${res.savedMinutes} min!`, "good");
          render();
        }
        break;
      }
      case "open-judge": {
        sound.sfx.tap();
        uiScreen = "judge_select";
        render();
        break;
      }
      case "judge-day": {
        sound.sfx.tap();
        startRound(Number(actionEl.dataset.dayIndex), true);
        break;
      }
      case "open-shop": {
        sound.sfx.tap();
        returnScreenFromShop = uiScreen;
        uiScreen = "shop";
        render();
        break;
      }
      case "close-shop": {
        sound.sfx.tap();
        uiScreen = returnScreenFromShop;
        render();
        break;
      }
      case "open-case-board": {
        sound.sfx.cluePin();
        returnScreenFromCaseBoard = uiScreen;
        uiScreen = "case_board";
        render();
        break;
      }
      case "close-case-board": {
        sound.sfx.tap();
        uiScreen = returnScreenFromCaseBoard;
        render();
        break;
      }
      case "buy-item": {
        const itemId = actionEl.dataset.itemId;
        if (!session) {
          session = createGameSession({
            seed: newSeed(),
            config: CONFIG,
            rounds: ROUNDS,
            events: EXTRA_EVENTS,
            clues: CLUES,
            titles: TITLES,
            suspects: SUSPECTS,
            nightPrepChoices: NIGHT_PREP_CHOICES,
            saveData: saved,
          });
        }
        const res = session.buyShopItem(itemId);
        if (res.ok) {
          sound.sfx.coin();
          saved = session.getSave();
          persistSave(storage, saved, CONFIG);
          addToast(`Bought ${res.item.name}!`, "good");
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        render();
        break;
      }
      case "reset-save": {
        clearSave(storage, CONFIG);
        saved = loadSave(null, CONFIG);
        session = null;
        sound.sfx.tap();
        render();
        break;
      }
      case "go-title": {
        stopTimers();
        sound.stopMusic();
        uiScreen = "title";
        render();
        break;
      }
      case "skip-tutorial": {
        saved.tutorialSeen = true;
        session.markTutorialSeen();
        persistSave(storage, saved, CONFIG);
        uiScreen = "guess";
        render();
        break;
      }
      case "next-tutorial": {
        sound.sfx.tap();
        if (tutorialStep < UI_TEXT.tutorialSteps.length - 1) {
          tutorialStep += 1;
          render();
        } else {
          saved.tutorialSeen = true;
          session.markTutorialSeen();
          persistSave(storage, saved, CONFIG);
          uiScreen = "guess";
          render();
        }
        break;
      }
      case "toggle-night-prep": {
        sound.sfx.tap();
        const id = actionEl.dataset.id;
        if (nightPrepSelected.includes(id)) {
          nightPrepSelected = nightPrepSelected.filter((x) => x !== id);
        } else if (nightPrepSelected.length < 3) {
          nightPrepSelected = [...nightPrepSelected, id];
        } else {
          nightPrepSelected = [...nightPrepSelected.slice(1), id];
        }
        render();
        break;
      }
      case "confirm-night-prep": {
        sound.sfx.success();
        session.applyNightPrep(nightPrepSelected);
        uiScreen = "guess";
        render();
        break;
      }
      case "lock-guess": {
        sound.sfx.success();
        const res = session.setGuessArrival(guessValue);
        uiScreen = res.phase === "snooze" ? "snooze" : "room";
        render();
        break;
      }
      case "tap-snooze": {
        const totalJumps = session.getSnapshot().day.snooze?.jumps ?? 2;
        if (snoozeJumps < totalJumps) {
          sound.sfx.snoozeBoing();
          snoozeJumps += 1;
          snoozePos = {
            left: 18 + Math.floor(Math.random() * 64),
            top: 20 + Math.floor(Math.random() * 60),
          };
          render();
        } else {
          sound.sfx.success();
          session.resolveSnooze({ caught: true });
          uiScreen = "room";
          addToast("Gotcha! Alarm crushed!", "good");
          render();
        }
        break;
      }
      case "give-up-snooze": {
        sound.sfx.error();
        triggerShake();
        session.resolveSnooze({ caught: false });
        uiScreen = "room";
        addToast("Snoozed! Time already slipping!", "bad");
        render();
        break;
      }
      case "close-spot":
      case "close-spot-backdrop": {
        activeSpotModal = null;
        render();
        break;
      }
      case "close-calendar": {
        calendarOpen = false;
        render();
        break;
      }
      case "secret-sleep": {
        calendarOpen = false;
        sound.sfx.fanfare();
        session.triggerSecretEnding();
        saveProgress();
        uiScreen = "report";
        render();
        break;
      }
      case "do-task": {
        actionBusy = true;
        const res = session.performTask(actionEl.dataset.taskId, actionEl.dataset.modeId);
        activeSpotModal = null;
        if (res.ok) {
          statusLine = res.quip || statusLine;
          if (res.forgotId) {
            sound.sfx.error();
            triggerShake();
            addToast(CONFIG.reactiveBanners?.forgotId || "Wait… did you forget your ID card?!", "warn");
          } else if (res.taskId === "freshen" && res.modeId === "rushed") {
            sound.sfx.success();
            addToast(CONFIG.reactiveBanners?.rushedFreshen || "Speed shower!", "info");
          } else {
            sound.sfx.success();
          }
          addFloatPop(`+${res.minutes}m`, 50, 38);
          handleLiveAlerts();
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        actionBusy = false;
        render();
        break;
      }
      case "collect-rice": {
        const res = session.collectRice();
        activeSpotModal = null;
        if (res.ok) {
          if (res.status === "collected") {
            sound.sfx.coin();
            addFloatPop(`+${res.energyGain}⚡`, 38, 32);
            addToast("Steaming rice packed! Multitask hero!", "good");
            statusLine = "Hot rice packed! Energy boosted!";
          } else {
            sound.sfx.error();
            triggerShake();
            addToast("Scraped burnt rice… smoky tragedy.", "bad");
            statusLine = "That rice could be used as charcoal.";
          }
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        render();
        break;
      }
      case "fill-water": {
        const res = session.fillWater();
        activeSpotModal = null;
        if (res.ok) {
          sound.sfx.waterSplash();
          addFloatPop("BUCKET FULL!", 20, 44);
          addToast(res.message, "good");
          statusLine = res.message;
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        render();
        break;
      }
      case "inspect-clue": {
        const res = session.inspectClue();
        activeSpotModal = null;
        if (res.ok) {
          sound.sfx.cluePin();
          clueModal = res.clue;
          saveProgress();
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        render();
        break;
      }
      case "close-clue": {
        clueModal = null;
        render();
        break;
      }
      case "choose-event": {
        const res = session.chooseEventOption(actionEl.dataset.eventId, actionEl.dataset.choiceId);
        if (res.ok) {
          sound.sfx.tap();
          statusLine = res.resultText;
          addToast(res.resultText, "info");
          handleLiveAlerts();
          if (uiScreen === "travel_anim" && !res.nextEvent) {
            if (session.getSnapshot().round.hasFinale && session.getSnapshot().day.phase === "accusation") {
              uiScreen = "accusation";
            } else {
              saveProgress();
              sound.sfx.stamp();
              if (session.getSnapshot().day.report?.onTime) sound.sfx.fanfare();
              uiScreen = "report";
            }
          }
        } else {
          sound.sfx.error();
          addToast(res.reason, "bad");
        }
        render();
        break;
      }
      case "back-to-room": {
        uiScreen = "room";
        render();
        break;
      }
      case "choose-travel": {
        if (actionBusy) return;
        actionBusy = true;
        const travelId = actionEl.dataset.travelId;
        const opt = CONFIG.travelOptions.find((t) => t.id === travelId);
        const res = session.selectTravel(travelId);
        actionBusy = false;
        if (!res.ok) {
          sound.sfx.error();
          addToast(res.reason, "bad");
          render();
          return;
        }
        runTravelAnimation(opt, res.phase);
        break;
      }
      case "accuse": {
        sound.sfx.stamp();
        session.submitAccusation(actionEl.dataset.suspectId);
        saveProgress();
        uiScreen = "report";
        render();
        break;
      }
      case "share-report": {
        const r = session.getSnapshot().day.report;
        const status = getMorningStatus(r);
        const challengeUrl = buildChallengeUrl({
          dayIndex: r.dayIndex ?? session.getSnapshot().day.dayIndex,
          seed: session.getSeed(),
          targetMin: r.arrivalMin,
        });
        const caption = formatShareText({
          dayName: r.dayName,
          title: r.title.name,
          guessLabel: r.guessLabel,
          actualLabel: r.arrivalLabel,
          outcome: UI_TEXT.reportStamps[r.stampKey] || r.stampKey,
          cluesFound: r.cluesFoundTotal,
          totalClues: r.totalClues,
          status,
          score: r.score,
          coinsEarned: r.coinsEarned,
          emojiStrip: r.emojiStrip,
          medalIcon: r.medal?.id !== "none" ? r.medal?.icon : "",
          attendancePct: r.attendanceAfter,
          gameUrl: challengeUrl,
        });
        try {
          const poster = await generateReportPosterBlob(r, { gameUrl: challengeUrl });
          shareModal = { ...poster, caption };
          shareFallbackText = null;
          sound.sfx.cluePin();
        } catch {
          shareFallbackText = caption;
          addToast("Poster failed — copy text below!", "warn");
        }
        render();
        break;
      }
      case "close-share":
      case "close-share-backdrop": {
        if (action === "close-share-backdrop" && e.target !== actionEl) return;
        shareModal = null;
        render();
        break;
      }
      case "download-poster": {
        if (!shareModal) return;
        triggerDownload(shareModal.dataUrl, shareModal.filename);
        sound.sfx.coin();
        addToast("PNG saved! Upload to WhatsApp Status!", "good");
        break;
      }
      case "copy-status": {
        if (!shareModal) return;
        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(shareModal.caption);
            sound.sfx.coin();
            addToast("Status text copied!", "good");
            shareFallbackText = null;
          } else {
            throw new Error("Clipboard unavailable");
          }
        } catch {
          shareFallbackText = shareModal.caption;
          addToast("Select & copy status below!", "warn");
        }
        render();
        break;
      }
      case "share-whatsapp-image": {
        if (!shareModal) return;
        const file = shareModal.blob
          ? new File([shareModal.blob], shareModal.filename, { type: "image/png" })
          : null;
        try {
          if (file && navigator.canShare?.({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: "Snooze Criminal Report",
              text: shareModal.caption,
            });
            sound.sfx.success();
            addToast("Shared!", "good");
            return;
          }
        } catch (err) {
          if (err?.name === "AbortError") return;
        }
        // Desktop fallback: save PNG + launch WhatsApp Web with prefilled status caption
        triggerDownload(shareModal.dataUrl, shareModal.filename);
        const waUrl = `https://wa.me/?text=${encodeURIComponent(shareModal.caption)}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
        addToast("PNG downloaded — attach it in WhatsApp!", "good");
        break;
      }
      case "next-day": {
        const nextIdx = session.getNextDayIndex();
        startRound(nextIdx, judgeMode);
        break;
      }
      case "retry-day": {
        const idx = session.getSnapshot().day.dayIndex;
        startRound(idx, judgeMode);
        break;
      }
    }
  });

  render();
}

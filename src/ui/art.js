import { formatTime } from "../engine/clock.js";
// Original inline SVG illustrations for "Neon Mohalla" visual style.
// Zero external images, zero copyrighted characters or logos.

export function renderTitleSkylineSvg() {
  return `
  <svg class="title-skyline" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="nmSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#120826"/>
        <stop offset="32%" stop-color="#311352"/>
        <stop offset="56%" stop-color="#9c2966"/>
        <stop offset="76%" stop-color="#ff7a3d"/>
        <stop offset="100%" stop-color="#1a0b2e"/>
      </linearGradient>
      <linearGradient id="nmSun" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff6a8"/>
        <stop offset="55%" stop-color="#ff9933"/>
        <stop offset="100%" stop-color="#ff3d9a"/>
      </linearGradient>
      <clipPath id="sunClip">
        <circle cx="180" cy="272" r="78"/>
      </clipPath>
    </defs>

    <rect width="360" height="640" fill="url(#nmSky)"/>

    <!-- Stars in clear upper sky behind title -->
    <g fill="#fff8dc" opacity="0.8">
      <circle cx="34" cy="48" r="1.6"/><circle cx="96" cy="28" r="1.2"/>
      <circle cx="258" cy="40" r="1.5"/><circle cx="322" cy="72" r="1.4"/>
      <circle cx="58" cy="118" r="1.1"/><circle cx="298" cy="128" r="1.6"/>
      <circle cx="176" cy="56" r="1.2"/><circle cx="222" cy="96" r="1.4"/>
      <circle cx="128" cy="146" r="1.1"/><circle cx="242" cy="158" r="1.3"/>
    </g>

    <!-- Retro slatted sunset sun positioned clearly in middle skyline window -->
    <g clip-path="url(#sunClip)">
      <circle cx="180" cy="272" r="78" fill="url(#nmSun)"/>
      <g fill="#7d215f" opacity="0.62">
        <rect x="92" y="276" width="176" height="4"/>
        <rect x="92" y="288" width="176" height="6"/>
        <rect x="92" y="302" width="176" height="8"/>
        <rect x="92" y="318" width="176" height="10"/>
        <rect x="92" y="335" width="176" height="13"/>
      </g>
    </g>

    <!-- Birds -->
    <g stroke="#2a0f3b" stroke-width="2.2" fill="none" stroke-linecap="round">
      <path d="M88 214 q6 -6 12 0 q6 -6 12 0"/>
      <path d="M244 198 q5 -5 10 0 q5 -5 10 0"/>
    </g>

    <!-- Distant Mohalla skyline + overhead water tanks -->
    <g fill="#260e3c">
      <rect x="0" y="294" width="58" height="140"/>
      <rect x="16" y="278" width="24" height="16"/>
      <rect x="56" y="318" width="50" height="116"/>
      <rect x="106" y="268" width="60" height="166"/>
      <rect x="122" y="252" width="26" height="16"/>
      <rect x="166" y="308" width="48" height="126"/>
      <rect x="214" y="278" width="64" height="156"/>
      <rect x="236" y="262" width="22" height="16"/>
      <rect x="278" y="298" width="82" height="136"/>
    </g>

    <!-- Antennas & sagging power lines -->
    <g stroke="#1a092a" stroke-width="2">
      <line x1="28" y1="278" x2="28" y2="266"/>
      <line x1="135" y1="252" x2="135" y2="236"/>
      <line x1="127" y1="241" x2="143" y2="241"/>
      <line x1="247" y1="262" x2="247" y2="246"/>
      <path d="M0 332 Q98 358 180 336 T360 342" fill="none" opacity="0.6"/>
    </g>

    <!-- Warm apartment windows -->
    <g fill="#ffd95a" opacity="0.86">
      <rect x="12" y="312" width="11" height="13" rx="2"/>
      <rect x="34" y="312" width="11" height="13" rx="2"/>
      <rect x="118" y="286" width="12" height="14" rx="2"/>
      <rect x="142" y="286" width="12" height="14" rx="2"/>
      <rect x="118" y="314" width="12" height="14" rx="2"/>
      <rect x="228" y="296" width="12" height="14" rx="2"/>
      <rect x="252" y="296" width="12" height="14" rx="2"/>
      <rect x="294" y="316" width="12" height="14" rx="2"/>
      <rect x="320" y="316" width="12" height="14" rx="2"/>
    </g>

    <!-- Palm silhouettes flanking sides cleanly -->
    <g fill="#160726">
      <path d="M28 380 Q22 332 14 306 L21 304 Q32 336 36 380 Z"/>
      <path d="M18 306 Q0 298 -8 312 Q10 308 18 310 Z"/>
      <path d="M18 306 Q36 292 50 304 Q34 302 18 308 Z"/>
      <path d="M332 380 Q338 332 346 306 L339 304 Q328 336 324 380 Z"/>
      <path d="M342 306 Q324 294 310 306 Q328 304 342 308 Z"/>
      <path d="M342 306 Q356 294 370 306 Q354 304 342 308 Z"/>
    </g>

    <!-- Glowing Chai Stall Neon Sign (fully visible inside safe margins!) -->
    <rect x="44" y="348" width="90" height="28" rx="6" fill="#200b34" stroke="#2dd4bf" stroke-width="2.2"/>
    <text x="89" y="366" text-anchor="middle" fill="#2dd4bf" font-size="11" font-weight="900" font-family="Trebuchet MS, sans-serif">CHAI 24x7</text>

    <!-- Neon horizon street grid -->
    <rect x="0" y="384" width="360" height="256" fill="#170929"/>
    <rect x="0" y="380" width="360" height="5" fill="#ff4fa3" opacity="0.72"/>
    <g stroke="#ff8c3b" stroke-width="1.8" opacity="0.38">
      <line x1="180" y1="385" x2="0" y2="640"/>
      <line x1="180" y1="385" x2="360" y2="640"/>
      <line x1="180" y1="385" x2="90" y2="640"/>
      <line x1="180" y1="385" x2="270" y2="640"/>
    </g>
    <g stroke="#ff4fa3" stroke-width="1.3" opacity="0.28">
      <line x1="0" y1="416" x2="360" y2="416"/>
      <line x1="0" y1="454" x2="360" y2="454"/>
    </g>
  </svg>`;
}

export function renderMiniMapSvg(phase, progress = 0) {
  const clamped = Math.max(0, Math.min(1, progress));
  const dotX = phase === "room" || phase === "snooze" || phase === "guess" ? 10 : phase === "report" || phase === "accusation" ? 58 : 10 + clamped * 48;
  const dotY = phase === "room" || phase === "snooze" ? 30 : phase === "report" || phase === "accusation" ? 14 : 30 - Math.sin(clamped * Math.PI) * 14 - clamped * 16;

  return `
  <svg viewBox="0 0 68 44" width="68" height="44" aria-label="Mohalla mini-map">
    <rect width="68" height="44" fill="#130926"/>
    <path d="M10 30 Q30 34 36 22 T58 14" fill="none" stroke="#ff4fa3" stroke-width="2.5" stroke-dasharray="3 2"/>
    <circle cx="10" cy="30" r="4" fill="#2dd4bf"/>
    <circle cx="58" cy="14" r="4" fill="#ffd95a"/>
    <circle cx="${dotX.toFixed(1)}" cy="${dotY.toFixed(1)}" r="4.5" fill="#fff" stroke="#ff8c3b" stroke-width="2"/>
    <text x="5" y="40" fill="#9de8df" font-size="6.2" font-weight="800">HOME</text>
    <text x="64" y="9" text-anchor="end" fill="#ffe680" font-size="6.2" font-weight="800">CAMPUS</text>
  </svg>`;
}

export function renderPortraitSvg(speaker = "You", mood = "sleepy") {
  const isDog = speaker.toLowerCase().includes("sheru") || speaker.toLowerCase().includes("dog");
  const isMom = speaker.toLowerCase().includes("mom");
  const isUncle = speaker.toLowerCase().includes("uncle");
  const isRoommate = speaker.toLowerCase().includes("roommate");

  if (isDog) {
    return `
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-label="Sheru the dog">
      <rect width="64" height="64" fill="#3a1954"/>
      <polygon points="16,26 10,8 26,18" fill="#d99145"/>
      <polygon points="48,26 54,8 38,18" fill="#d99145"/>
      <circle cx="32" cy="35" r="20" fill="#e6a65c"/>
      <ellipse cx="32" cy="42" rx="11" ry="8" fill="#fff1d6"/>
      <circle cx="24" cy="31" r="3" fill="#1e1038"/>
      <circle cx="40" cy="31" r="3" fill="#1e1038"/>
      <ellipse cx="32" cy="39" rx="4.5" ry="3" fill="#1e1038"/>
      <path d="M26 46 q6 6 12 0" fill="none" stroke="#ff4f7b" stroke-width="3" stroke-linecap="round"/>
      <rect x="20" y="52" width="24" height="6" rx="3" fill="#ff4fa3"/>
    </svg>`;
  }

  const skin = isMom ? "#f0ba8d" : isUncle ? "#d99d73" : isRoommate ? "#e8b489" : "#e3ab7e";
  const hair = isUncle ? "#cbd5e1" : isMom ? "#1f1230" : isRoommate ? "#4a2511" : "#190d29";
  const shirt = isMom ? "#ff4fa3" : isUncle ? "#2dd4bf" : isRoommate ? "#ff8c3b" : "#38bdf8";

  let eyes = `<circle cx="24" cy="33" r="2.7" fill="#1a0d2b"/><circle cx="40" cy="33" r="2.7" fill="#1a0d2b"/>`;
  let mouth = `<path d="M26 43 q6 5 12 0" stroke="#471d29" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  let extra = "";

  if (mood === "sleepy") {
    eyes = `<path d="M20 33 q4 3 8 0" stroke="#1a0d2b" stroke-width="2.6" fill="none" stroke-linecap="round"/>
            <path d="M36 33 q4 3 8 0" stroke="#1a0d2b" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    mouth = `<ellipse cx="32" cy="43" rx="3.5" ry="4" fill="#471d29"/>`;
    extra = `<text x="47" y="18" fill="#ffd95a" font-size="11" font-weight="900">Z</text>`;
  } else if (mood === "panicked" || mood === "shocked") {
    eyes = `<circle cx="24" cy="32" r="4.5" fill="#fff"/><circle cx="24" cy="32" r="2" fill="#1a0d2b"/>
            <circle cx="40" cy="32" r="4.5" fill="#fff"/><circle cx="40" cy="32" r="2" fill="#1a0d2b"/>`;
    mouth = `<ellipse cx="32" cy="44" rx="5.5" ry="4.5" fill="#3a0d1c"/>`;
    extra = `<path d="M51 16 q4 7 0 11 q-4 -4 0 -11" fill="#38bdf8"/>`;
  } else if (mood === "happy" || mood === "smug") {
    mouth = `<path d="M24 41 q8 9 16 0" stroke="#471d29" stroke-width="2.8" fill="#fff" stroke-linecap="round"/>`;
    extra = `<circle cx="19" cy="39" r="3" fill="#ff6b9d" opacity="0.5"/><circle cx="45" cy="39" r="3" fill="#ff6b9d" opacity="0.5"/>`;
  } else if (mood === "burnt") {
    eyes = `<text x="20" y="36" font-size="10" fill="#1a0d2b" font-weight="900">×</text>
            <text x="36" y="36" font-size="10" fill="#1a0d2b" font-weight="900">×</text>`;
    mouth = `<path d="M26 44 q6 -4 12 0" stroke="#22101f" stroke-width="2.5" fill="none"/>`;
    extra = `<circle cx="32" cy="34" r="16" fill="#111" opacity="0.22"/>`;
  }

  return `
  <svg viewBox="0 0 64 64" width="100%" height="100%" aria-label="${speaker} portrait (${mood})">
    <rect width="64" height="64" fill="#351652"/>
    <circle cx="32" cy="60" r="20" fill="${shirt}"/>
    <circle cx="32" cy="33" r="18" fill="${skin}"/>
    ${
      isMom
        ? `<path d="M12 31 q2 -21 20 -21 q20 0 20 21 q-8 -11 -20 -11 q-12 0 -20 11" fill="${hair}"/>
           <circle cx="32" cy="28" r="2.2" fill="#ff3b5c"/>`
        : isUncle
          ? `<path d="M15 28 q4 -16 17 -16 q13 0 17 16 q-6 -7 -17 -7 q-11 0 -17 7" fill="${hair}"/>
             <path d="M22 39 q5 -4 10 0 q5 -4 10 0" stroke="#475569" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
          : `<path d="M14 29 q2 -18 18 -18 q18 0 18 18 q-5 -8 -18 -9 q-11 1 -18 9" fill="${hair}"/>
             <path d="M19 16 q7 -9 14 -2 q6 -8 12 2" fill="${hair}"/>`
    }
    ${eyes}
    ${mouth}
    ${extra}
  </svg>`;
}

export function renderRoomSvg({ day, round, clue }) {
  const done = day.completedTasks || {};
  const riceStatus = day.rice?.status || "idle";
  const waterActive = day.waterWindow?.status === "active";
  const waterFilled = day.waterWindow?.status === "filled";
  const clueSpot = !day.clueCollected && clue ? clue.spot : null;
  const deadlineHot = day.deadlineTask && !day.deadlineTask.missed && !done[day.deadlineTask.taskId];
  const isSunday = Boolean(round.hasCalendarSecret);
  const clockMin = Number.isFinite(day.clockMin) ? day.clockMin : 570;
  const isUrgent = clockMin >= 645;
  const minAngle = ((clockMin % 60) / 60) * 360;
  const hourAngle = (((clockMin / 60) % 12) / 12) * 360;

  const sparkle = (x, y, label) => `
    <g class="clue-sparkle" transform="translate(${x}, ${y})">
      <circle r="13" fill="#ffd95a" opacity="0.28"/>
      <polygon points="0,-10 3,-3 10,0 3,3 0,10 -3,3 -10,0 -3,-3" fill="#fff3a1" stroke="#ff4fa3" stroke-width="1.5"/>
      <text y="21" text-anchor="middle" fill="#fff3a1" font-size="8.5" font-weight="900">${label}</text>
    </g>`;

  const chipTag = (x, y, text, color = "#190c30", border = "#ff8c3b", textCol = "#fff") => `
    <g class="hotspot-badge" transform="translate(${x}, ${y})">
      <rect x="-32" y="-11" width="64" height="20" rx="10" fill="${color}" stroke="${border}" stroke-width="1.8" opacity="0.95"/>
      <text y="3" text-anchor="middle" fill="${textCol}" font-size="9.5" font-weight="900">${text}</text>
    </g>`;

  return `
  <svg class="room-svg" viewBox="0 0 360 350" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Interactive student room">
    <defs>
      <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3c1b5f"/>
        <stop offset="62%" stop-color="#6a2768"/>
        <stop offset="100%" stop-color="#8b3461"/>
      </linearGradient>
      <linearGradient id="winSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c1252"/>
        <stop offset="55%" stop-color="#d43f71"/>
        <stop offset="100%" stop-color="#ffb347"/>
      </linearGradient>
      <linearGradient id="floorGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2b1644"/>
        <stop offset="100%" stop-color="#190b2a"/>
      </linearGradient>
      <linearGradient id="sunBeam" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffb347" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#ff4fa3" stop-opacity="0"/>
      </linearGradient>
    </defs>

    <!-- Ceiling & Back Wall -->
    <rect x="0" y="0" width="360" height="252" fill="url(#wallGrad)"/>
    <rect x="0" y="0" width="360" height="26" fill="#230e3d"/>
    <!-- Tube light glow -->
    <rect x="115" y="10" width="130" height="5" rx="2.5" fill="#e0f2fe"/>
    <ellipse cx="180" cy="24" rx="115" ry="18" fill="#7dd3fc" opacity="0.16"/>

    <!-- Spinning Ceiling Fan -->
    <g>
      <rect x="177" y="15" width="6" height="21" fill="#1e1033"/>
      <g class="fan-blades">
        <rect x="130" y="33" width="100" height="6" rx="3" fill="#281242" stroke="#ff8c3b" stroke-width="0.8"/>
        <rect x="177" y="12" width="6" height="48" rx="3" fill="#281242" stroke="#ff8c3b" stroke-width="0.8"/>
      </g>
      <circle cx="180" cy="36" r="7" fill="#ffd95a"/>
    </g>

    <!-- Sunset Balcony Window -->
    <g>
      <rect x="132" y="54" width="96" height="74" rx="4" fill="url(#winSky)" stroke="#230d38" stroke-width="5"/>
      <circle cx="180" cy="96" r="18" fill="#ffe66d" opacity="0.9"/>
      <path d="M132 108 L152 98 L168 106 L190 92 L228 108 L228 128 L132 128 Z" fill="#2b1040"/>
      ${
        deadlineHot
          ? `<g transform="translate(152, 108)">
              <rect width="38" height="14" rx="3" fill="#ff3b5c" stroke="#ffd95a" stroke-width="1"/>
              <circle cx="8" cy="14" r="3" fill="#111"/><circle cx="30" cy="14" r="3" fill="#111"/>
             </g>`
          : ""
      }
      <!-- Iron grill -->
      <g stroke="#210d35" stroke-width="2.5">
        <line x1="156" y1="54" x2="156" y2="128"/>
        <line x1="180" y1="54" x2="180" y2="128"/>
        <line x1="204" y1="54" x2="204" y2="128"/>
        <line x1="132" y1="90" x2="228" y2="90"/>
      </g>
    </g>

    <!-- Live Analog Wall Clock synced to game minutes -->
    <g id="room-analog-clock" transform="translate(103, 52)">
      <circle id="room-clock-face" r="16" fill="${isUrgent ? "#450a18" : "#fff6ea"}" stroke="${isUrgent ? "#ff3b5c" : "#ff8c3b"}" stroke-width="3"/>
      <circle r="2" fill="${isUrgent ? "#fff" : "#1e1033"}"/>
      <line id="room-clock-hour" x1="0" y1="0" x2="0" y2="-8" stroke="${isUrgent ? "#ffd95a" : "#1e1033"}" stroke-width="2.4" stroke-linecap="round" transform="rotate(${hourAngle.toFixed(1)})"/>
      <line id="room-clock-min" x1="0" y1="0" x2="0" y2="-11.5" stroke="${isUrgent ? "#ff4fa3" : "#e11d48"}" stroke-width="1.8" stroke-linecap="round" transform="rotate(${minAngle.toFixed(1)})"/>
      <!-- Digital readout under the dial -->
      <rect x="-24" y="21" width="48" height="15" rx="4" fill="#0f0a20" stroke="${isUrgent ? "#ff3b5c" : "#ff8c3b"}" stroke-width="1.5" id="room-clock-digital-box"/>
      <text id="room-clock-digital" y="31.5" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="900" fill="${isUrgent ? "#ff8fa3" : "#5eead4"}">${formatTime(clockMin)}</text>
    </g>

    <!-- Mosaic Terrazzo Floor -->
    <rect x="0" y="250" width="360" height="100" fill="url(#floorGrad)"/>
    <g stroke="#ff4fa3" stroke-width="1" opacity="0.22">
      <line x1="0" y1="274" x2="360" y2="274"/>
      <line x1="0" y1="302" x2="360" y2="302"/>
      <line x1="0" y1="332" x2="360" y2="332"/>
      <line x1="72" y1="250" x2="38" y2="350"/>
      <line x1="144" y1="250" x2="132" y2="350"/>
      <line x1="216" y1="250" x2="228" y2="350"/>
      <line x1="288" y1="250" x2="322" y2="350"/>
    </g>
    <!-- Diagonal Sunset Light Beam + Floating Dust Motes -->
    <polygon points="132,128 228,128 310,335 76,335" fill="url(#sunBeam)" pointer-events="none"/>
    ${isUrgent ? `<rect x="0" y="0" width="360" height="350" fill="#ff1e56" opacity="0.09" pointer-events="none"/>` : ""}
    <g fill="#fff3b0" pointer-events="none">
      <circle class="dust-mote" cx="152" cy="176" r="1.8" opacity="0.7"/>
      <circle class="dust-mote delay" cx="204" cy="202" r="1.5" opacity="0.6"/>
      <circle class="dust-mote delay2" cx="174" cy="228" r="2.1" opacity="0.55"/>
    </g>

    <!-- Framed Retro Poster -->
    <g transform="translate(84, 94)">
      <rect width="30" height="40" rx="3" fill="#1e0f38" stroke="#ffd95a" stroke-width="2"/>
      <circle cx="15" cy="18" r="7" fill="#ff4fa3"/>
      <rect x="6" y="28" width="18" height="4" rx="2" fill="#2dd4bf"/>
    </g>

    <!-- WALL CALENDAR (Tappable — holds Secret Ending!) -->
    <g class="room-hotspot" data-spot="calendar" role="button" tabindex="0" aria-label="Wall calendar showing ${round.dayName}">
      <rect x="242" y="56" width="46" height="54" rx="5" fill="#fff6ea" stroke="${isSunday ? "#ffd95a" : "#ff4fa3"}" stroke-width="${isSunday ? 3.5 : 2.2}"/>
      <rect x="242" y="56" width="46" height="17" rx="4" fill="${isSunday ? "#ff3b5c" : "#7c2d6e"}"/>
      <text x="265" y="68" text-anchor="middle" fill="#fff" font-size="9" font-weight="900">${round.shortDay}</text>
      <text x="265" y="95" text-anchor="middle" fill="#1d0d33" font-size="18" font-weight="900">${round.dateLabel}</text>
      ${isSunday ? `<circle cx="284" cy="60" r="6" fill="#ffd95a" class="clue-sparkle"/>` : ""}
      ${chipTag(265, 122, isSunday ? "SUN!!" : round.shortDay, "#1b0d30", isSunday ? "#ffd95a" : "#2dd4bf", isSunday ? "#ffd95a" : "#bff8f0")}
    </g>

    <!-- BATHROOM / TAP & BUCKET -->
    <g class="room-hotspot ${done.freshen ? "done" : ""}" data-spot="bathroom" role="button" tabindex="0" aria-label="Bathroom and water tap">
      <rect x="10" y="68" width="66" height="182" rx="6" fill="#1c3f59" stroke="#2dd4bf" stroke-width="2.5"/>
      <rect x="18" y="80" width="50" height="72" rx="4" fill="#235775" opacity="0.7"/>
      <circle cx="63" cy="166" r="4" fill="#ffd95a"/>
      <!-- Hanging towel -->
      <path d="M22 108 h24 v38 l-6 -4 l-6 4 l-6 -4 l-6 4 z" fill="#ff4fa3"/>
      <!-- Bucket + Tap -->
      <rect x="22" y="218" width="34" height="28" rx="4" fill="#0ea5e9" stroke="#bae6fd" stroke-width="2"/>
      ${
        waterActive
          ? `<rect x="37" y="182" width="5" height="40" fill="#7dd3fc" opacity="0.9"/>
             <circle cx="39" cy="222" r="8" fill="#bae6fd" opacity="0.6" class="clue-sparkle"/>`
          : waterFilled
            ? `<ellipse cx="39" cy="220" rx="14" ry="4" fill="#7dd3fc"/>`
            : ""
      }
      ${chipTag(43, 198, waterActive ? "WATER!" : done.freshen ? "BATH ✓" : "BATH", waterActive ? "#083344" : "#190c30", waterActive ? "#38bdf8" : done.freshen ? "#34d399" : "#2dd4bf")}
    </g>

    <!-- BED (Clean Room) -->
    <g class="room-hotspot ${done.clean ? "done" : ""}" data-spot="bed" role="button" tabindex="0" aria-label="Bed and room cleanup">
      <!-- Headboard -->
      <rect x="86" y="188" width="12" height="68" rx="3" fill="#4f2042"/>
      <rect x="212" y="206" width="10" height="50" rx="2" fill="#4f2042"/>
      <!-- Mattress & rumpled sunset blanket -->
      <rect x="92" y="212" width="122" height="32" rx="6" fill="#fff1e6"/>
      <path d="M126 212 H210 Q216 212 216 220 V244 H122 Q118 228 126 212 Z" fill="${done.clean ? "#2dd4bf" : "#ff4fa3"}"/>
      <ellipse cx="110" cy="212" rx="16" ry="8" fill="#ffd95a"/>
      <!-- Bed frame -->
      <rect x="88" y="242" width="132" height="12" rx="3" fill="#3a1639"/>
      ${!done.clean ? `<text x="168" y="236" text-anchor="middle" fill="#ffe66d" font-size="14">🧦</text>` : ""}
      ${chipTag(154, 196, done.clean ? "BED ✓" : "BED", "#190c30", done.clean ? "#34d399" : "#ff4fa3")}
    </g>

    <!-- STOVE & PRESSURE COOKER (Tiffin & Parallel Cooking) -->
    <g class="room-hotspot ${done.tiffin && riceStatus !== "ready" ? "done" : ""}" data-spot="stove" role="button" tabindex="0" aria-label="Stove and pressure cooker">
      <rect x="92" y="142" width="90" height="42" rx="5" fill="#2d1d46" stroke="#ff8c3b" stroke-width="2"/>
      <rect x="98" y="146" width="78" height="8" rx="2" fill="#5b3b7c"/>
      <!-- Gas stove -->
      <rect x="112" y="138" width="46" height="8" rx="2" fill="#cbd5e1"/>
      ${
        riceStatus === "cooking" || riceStatus === "ready"
          ? `<path d="M125 138 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0" fill="#38bdf8"/>`
          : ""
      }
      <!-- Steel pressure cooker -->
      <rect x="118" y="114" width="34" height="24" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
      <rect x="151" y="120" width="15" height="5" rx="2" fill="#1e1033"/>
      <rect x="131" y="106" width="8" height="8" rx="2" fill="#334155"/>
      ${
        riceStatus === "cooking"
          ? `<circle class="steam-puff" cx="135" cy="100" r="5" fill="#fff" opacity="0.75"/>
             <circle class="steam-puff delay" cx="141" cy="96" r="4" fill="#fff" opacity="0.65"/>`
          : riceStatus === "ready"
            ? `<circle cx="135" cy="118" r="24" fill="none" stroke="#34d399" stroke-width="3" class="clue-sparkle"/>
               <circle class="steam-puff" cx="135" cy="96" r="6" fill="#a7f3d0" opacity="0.9"/>`
            : riceStatus === "burnt"
              ? `<circle class="steam-puff" cx="135" cy="96" r="9" fill="#1f2937" opacity="0.85"/>
                 <circle class="steam-puff delay" cx="145" cy="92" r="7" fill="#ef4444" opacity="0.7"/>`
              : ""
      }
      ${chipTag(
        136,
        170,
        riceStatus === "ready"
          ? "COLLECT!"
          : riceStatus === "cooking"
            ? "COOKING…"
            : riceStatus === "burnt"
              ? "BURNT!"
              : done.tiffin
                ? "TIFFIN ✓"
                : "STOVE",
        riceStatus === "ready" ? "#064e3b" : riceStatus === "burnt" ? "#450a0a" : "#190c30",
        riceStatus === "ready" ? "#34d399" : riceStatus === "burnt" ? "#ff3b5c" : "#ff8c3b"
      )}
    </g>

    <!-- STUDY DESK & BAG -->
    <g class="room-hotspot ${done.dress ? "done" : ""}" data-spot="desk" role="button" tabindex="0" aria-label="Study desk, phone, and backpack">
      <rect x="228" y="210" width="76" height="10" rx="3" fill="#b45309" stroke="#fcd34d" stroke-width="1.5"/>
      <rect x="234" y="220" width="8" height="44" fill="#78350f"/>
      <rect x="290" y="220" width="8" height="44" fill="#78350f"/>
      <!-- Glowing phone -->
      <rect x="236" y="198" width="14" height="12" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5"/>
      <!-- Backpack -->
      <rect x="260" y="182" width="32" height="28" rx="8" fill="#ff6b35" stroke="#ffe66d" stroke-width="1.8"/>
      <rect x="266" y="194" width="20" height="10" rx="3" fill="#9a3412"/>
      ${chipTag(266, 240, done.dress ? "BAG ✓" : "DESK", "#190c30", done.dress ? "#34d399" : "#ffd95a")}
    </g>

    <!-- DUSTBIN -->
    <g class="room-hotspot ${done.garbage ? "done" : ""}" data-spot="dustbin" role="button" tabindex="0" aria-label="Dustbin and garbage bag">
      <polygon points="274,292 296,292 292,324 278,324" fill="${deadlineHot ? "#ff3b5c" : "#334155"}" stroke="${deadlineHot ? "#ffd95a" : "#94a3b8"}" stroke-width="2"/>
      <rect x="272" y="286" width="26" height="6" rx="2" fill="#cbd5e1"/>
      ${deadlineHot ? `<circle cx="285" cy="285" r="18" fill="none" stroke="#ff4fa3" stroke-width="2.5" class="clue-sparkle"/>` : ""}
      ${chipTag(285, 336, deadlineHot ? "VAN 9:45!" : done.garbage ? "BIN ✓" : "BIN", deadlineHot ? "#4c0519" : "#190c30", deadlineHot ? "#ff4fa3" : done.garbage ? "#34d399" : "#94a3b8")}
    </g>

    <!-- EXIT DOOR TO MOHALLA -->
    <g class="room-hotspot" data-spot="door" role="button" tabindex="0" aria-label="Exit door to travel to college">
      <rect x="304" y="96" width="52" height="162" rx="5" fill="#4c1d3d" stroke="#ff8c3b" stroke-width="3"/>
      <rect x="311" y="106" width="38" height="62" rx="3" fill="#6b2149"/>
      <rect x="311" y="178" width="38" height="68" rx="3" fill="#6b2149"/>
      <!-- Neon street light leak under door -->
      <rect x="306" y="256" width="48" height="5" fill="#ffd95a" opacity="0.85"/>
      <circle cx="315" cy="172" r="4.5" fill="#ffd95a"/>
      ${chipTag(330, 140, "LEAVE →", "#7c2d12", "#ffd95a", "#fff7d6")}
    </g>

    <!-- Animated Player Avatar Standing in Room -->
    <g transform="translate(182, 260)" pointer-events="none">
      <ellipse cx="0" cy="40" rx="18" ry="6" fill="#000" opacity="0.35"/>
      <rect x="-10" y="18" width="8" height="22" rx="4" fill="#1e293b"/>
      <rect x="2" y="18" width="8" height="22" rx="4" fill="#1e293b"/>
      <rect x="-12" y="-6" width="24" height="26" rx="8" fill="#38bdf8"/>
      <circle cx="0" cy="-20" r="14" fill="#e3ab7e"/>
      <path d="M-14 -24 q14 -20 28 0 q-7 -8 -14 -8 q-7 0 -14 8" fill="#190d29"/>
      ${
        day.mood === "happy"
          ? `<circle cx="-5" cy="-20" r="2" fill="#111"/><circle cx="5" cy="-20" r="2" fill="#111"/><path d="M-5 -13 q5 5 10 0" stroke="#471d29" stroke-width="2" fill="none"/>`
          : day.mood === "panicked"
            ? `<circle cx="-5" cy="-21" r="3" fill="#fff"/><circle cx="-5" cy="-21" r="1.4" fill="#111"/><circle cx="5" cy="-21" r="3" fill="#fff"/><circle cx="5" cy="-21" r="1.4" fill="#111"/><ellipse cx="0" cy="-12" rx="4" ry="3.5" fill="#3a0d1c"/>`
            : `<path d="M-8 -20 h6" stroke="#111" stroke-width="2" stroke-linecap="round"/><path d="M2 -20 h6" stroke="#111" stroke-width="2" stroke-linecap="round"/><ellipse cx="0" cy="-13" rx="3" ry="3" fill="#471d29"/>`
      }
    </g>

    <!-- Clue Sparkle Indicator -->
    ${clueSpot === "desk" ? sparkle(245, 190, "CLUE") : ""}
    ${clueSpot === "bed" ? sparkle(185, 224, "CLUE") : ""}
    ${clueSpot === "bathroom" ? sparkle(54, 150, "CLUE") : ""}
    ${clueSpot === "stove" ? sparkle(164, 114, "CLUE") : ""}
  </svg>`;
}

export function renderTravelSceneSvg(travelOption) {
  const ride = travelOption?.icon || "🚌";
  const speedClass = travelOption?.id === "scooty" ? "2.1s" : travelOption?.id === "auto" ? "2.8s" : "3.7s";

  const midBuildings = `
    <g fill="#2d1045">
      <rect x="0" y="96" width="54" height="120"/><rect x="58" y="70" width="46" height="146"/>
      <rect x="108" y="110" width="60" height="106"/><rect x="172" y="64" width="58" height="152"/>
      <rect x="234" y="88" width="52" height="128"/><rect x="290" y="78" width="70" height="138"/>
    </g>
    <g fill="#ffd95a" opacity="0.72">
      <rect x="12" y="114" width="10" height="12"/><rect x="30" y="114" width="10" height="12"/>
      <rect x="70" y="90" width="10" height="12"/><rect x="184" y="86" width="12" height="14"/>
      <rect x="206" y="86" width="12" height="14"/><rect x="306" y="98" width="12" height="14"/>
    </g>`;

  const frontShops = `
    <g>
      <rect x="8" y="138" width="78" height="72" fill="#230d38" stroke="#2dd4bf" stroke-width="2"/>
      <rect x="8" y="138" width="78" height="18" fill="#0f766e"/>
      <text x="47" y="151" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="900">CHAI STALL</text>
      <rect x="102" y="148" width="72" height="62" fill="#2c103b" stroke="#ff8c3b" stroke-width="2"/>
      <rect x="102" y="148" width="72" height="18" fill="#c2410c"/>
      <text x="138" y="161" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="900">SHARMA MART</text>
      <rect x="192" y="140" width="66" height="70" fill="#1e0b31" stroke="#ff4fa3" stroke-width="2"/>
      <rect x="192" y="140" width="66" height="18" fill="#9d174d"/>
      <text x="225" y="153" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="900">XEROX</text>
      <text x="284" y="206" font-size="26">🐕</text>
      <rect x="316" y="102" width="6" height="108" fill="#140924"/>
      <circle cx="319" cy="100" r="8" fill="#ffd95a"/>
    </g>`;

  return `
  <div class="travel-stage">
    <svg viewBox="0 0 360 280" width="100%" height="100%" style="position:absolute;inset:0" aria-hidden="true">
      <defs>
        <linearGradient id="trSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#190a32"/>
          <stop offset="56%" stop-color="#892865"/>
          <stop offset="100%" stop-color="#ff8c3b"/>
        </linearGradient>
      </defs>
      <rect width="360" height="280" fill="url(#trSky)"/>
      <circle cx="235" cy="112" r="56" fill="#ffd95a" opacity="0.88"/>
      <rect x="0" y="210" width="360" height="70" fill="#170b2b"/>
      <line x1="0" y1="210" x2="360" y2="210" stroke="#2dd4bf" stroke-width="3"/>
      <line x1="0" y1="246" x2="360" y2="246" stroke="#ffd95a" stroke-width="3" stroke-dasharray="24 16"/>
    </svg>

    <div class="parallax-track mid">
      <svg viewBox="0 0 360 280" width="50%" height="100%" aria-hidden="true">${midBuildings}</svg>
      <svg viewBox="0 0 360 280" width="50%" height="100%" aria-hidden="true">${midBuildings}</svg>
    </div>

    <div class="parallax-track front" style="animation-duration:${speedClass}">
      <svg viewBox="0 0 360 280" width="50%" height="100%" aria-hidden="true">${frontShops}</svg>
      <svg viewBox="0 0 360 280" width="50%" height="100%" aria-hidden="true">${frontShops}</svg>
    </div>

    <div class="rider-layer" style="font-size:3.8rem;transform:scaleX(-1)" aria-hidden="true">${ride}</div>
  </div>`;
}

export function renderCaseBoardSvg(cluesFoundIds = [], cluesMap = {}, revealed = false) {
  const orderedIds = Object.keys(cluesMap);
  const coords = [
    { x: 64, y: 62 },
    { x: 256, y: 62 },
    { x: 56, y: 176 },
    { x: 264, y: 176 },
    { x: 160, y: 238 },
  ];
  const center = { x: 160, y: 132 };

  const yarns = orderedIds
    .map((id, i) => {
      const p = coords[i];
      const found = cluesFoundIds.includes(id);
      return `<line x1="${p.x}" y1="${p.y}" x2="${center.x}" y2="${center.y}" stroke="${found ? "#ff3b5c" : "#64748b"}" stroke-width="${found ? 2.5 : 1.5}" stroke-dasharray="${found ? "none" : "4 4"}" opacity="${found ? 0.92 : 0.45}"/>`;
    })
    .join("");

  const pins = orderedIds
    .map((id, i) => {
      const p = coords[i];
      const clue = cluesMap[id];
      const found = cluesFoundIds.includes(id);
      return `
        <g transform="translate(${p.x}, ${p.y})">
          <rect x="-42" y="-26" width="84" height="52" rx="6" fill="${found ? "#fff6ea" : "#24143c"}" stroke="${found ? "#ff8c3b" : "#475569"}" stroke-width="2"/>
          <circle cx="0" cy="-24" r="4.5" fill="${found ? "#ff3b5c" : "#64748b"}"/>
          <text y="-2" text-anchor="middle" font-size="18">${found ? clue.icon : "❓"}</text>
          <text y="16" text-anchor="middle" fill="${found ? "#1b0d33" : "#94a3b8"}" font-size="8" font-weight="900">${found ? clue.shortLabel.toUpperCase() : `DAY ${clue.day}`}</text>
        </g>`;
    })
    .join("");

  return `
  <svg viewBox="0 0 320 282" width="100%" role="img" aria-label="Detective Case Board linking collected clues to the culprit">
    <rect width="320" height="282" rx="14" fill="#2c1638" stroke="#ff8c3b" stroke-width="3"/>
    <rect x="8" y="8" width="304" height="266" rx="10" fill="#3a1c42" opacity="0.6"/>
    ${yarns}
    <g transform="translate(${center.x}, ${center.y})">
      <circle r="38" fill="${revealed ? "#ffd95a" : "#160926"}" stroke="${revealed ? "#ff3b5c" : "#ff4fa3"}" stroke-width="3.5"/>
      <text y="8" text-anchor="middle" font-size="28">${revealed ? "🪞" : "🕵️"}</text>
      <text y="26" text-anchor="middle" fill="${revealed ? "#1d0d33" : "#ffd95a"}" font-size="8.5" font-weight="900">${revealed ? "IT'S ME!" : "CULPRIT?"}</text>
    </g>
    ${pins}
  </svg>`;
}

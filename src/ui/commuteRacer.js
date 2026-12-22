// Pseudo-3D commute: widescreen-aware, camera follows the player, moving traffic, roadside scenery, college gate.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TRAFFIC_COLORS = ["#d9d9de", "#2a6fdb", "#c0392b", "#27ae60", "#f1c40f", "#7f8c8d", "#8e44ad"];

export function createCommuteRacer({ canvas, travelOption, hazards = [], onHudUpdate, onEventSfx, onComplete }) {
  const ctx = canvas.getContext("2d");
  const physics = travelOption?.physics || { topSpeed: 120, boostSpeed: 165, accel: 120, handling: 1.9, actionLabel: "BOOST", actionIcon: "⚡", actionType: "boost", distance: 1100, accent: "#2dd4bf" };
  const reducedMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const vid = String(travelOption?.id || "").toLowerCase();
  const kind = vid.includes("walk") || vid.includes("run") ? "walk" : vid.includes("bus") ? "bus" : vid.includes("auto") ? "auto" : vid.includes("cycle") || vid.includes("bike") ? "cycle" : vid.includes("scoot") ? "scooty" : "auto";
  const targetDistance = physics.distance;

  const H = 360, HORIZON = 148, VIEW = 220;
  const br = canvas.parentElement?.getBoundingClientRect?.();
  const aspect = br && br.width > 50 && br.height > 50 ? br.width / br.height : 400 / 360;
  const W = Math.round(clamp(H * aspect, 400, 820));
  const RW = Math.min(W * 0.94, 520);
  const UNIT = RW / 376;
  const dpr = Math.min(3, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.touchAction = "none";
  const baseTransform = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  baseTransform();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const input = { left: false, right: false, gas: false, brake: false, action: false, axis: null };
  let playerX = 0, steerVel = 0, speed = physics.topSpeed * 0.55;
  let distance = 0, boostEnergy = 100, boostActive = false, brakeOn = false;
  let bellWave = 0, shakeTimer = 0, hitFlash = 0, hits = 0, boostsCollected = 0, dodgesScored = 0, clearUsed = 0;
  let finishCalled = false, rafId = null, lastTs = performance.now(), lastHudEmit = 0, spawnCursor = 150, padPrevAction = false;
  let entities = [], floatingText = null, dust = [];

  function pickHazard() {
    if (!hazards.length) return { id: "cow", icon: "🐄", clearable: true, hitPenalty: 0.4, width: 0.24 };
    return hazards[Math.floor(Math.random() * hazards.length)];
  }

  function populateEntities() {
    while (spawnCursor < targetDistance - 70) {
      const r = Math.random();
      if (r < 0.26) {
        entities.push({ kind: "boost", z: spawnCursor, x: Math.random() * 1.4 - 0.7, width: 0.28, resolved: false });
      } else if (r < 0.58) {
        const type = ["car", "car", "auto", "bus", "bike"][Math.floor(Math.random() * 5)];
        entities.push({
          kind: "traffic", type, z: spawnCursor, x: (Math.random() < 0.5 ? -0.5 : 0.5) + (Math.random() - 0.5) * 0.12,
          v: physics.topSpeed * (0.28 + Math.random() * 0.14), color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
          width: type === "bus" ? 0.3 : type === "bike" ? 0.14 : 0.23, hitPenalty: 0.35, resolved: false, label: "TRAFFIC!",
        });
      } else {
        const hz = pickHazard();
        entities.push({ kind: "hazard", id: hz.id, z: spawnCursor, x: Math.random() * 1.5 - 0.75, icon: hz.icon, label: hz.label, clearable: Boolean(hz.clearable), hitPenalty: hz.hitPenalty ?? 0.4, width: hz.width ?? 0.24, resolved: false, scared: false });
      }
      spawnCursor += 95 + Math.random() * 65;
    }
  }
  populateEntities();

  const getCurveAt = (z) => (reducedMotion ? 0 : Math.sin(z * 0.0042) * 0.65 + Math.sin(z * 0.0095) * 0.28);
  const showFloat = (text, color = "#ffd95a") => { floatingText = { text, color, life: 0.9 }; };

  function project(dz, curve) {
    const t = clamp(1 - dz / VIEW, 0, 1);
    const p = Math.pow(t, 1.85);
    return { t, p, y: HORIZON + p * (H - HORIZON), w: 30 + p * (RW - 30), cx: W * 0.5 + curve * Math.pow(1 - t, 1.7) * 95 };
  }
  const screenX = (pr, lateral) => pr.cx + (lateral - playerX) * pr.w * 0.44;

  function triggerClearAction() {
    if (bellWave > 0.2) return;
    bellWave = 1; clearUsed += 1;
    onEventSfx?.(kind === "cycle" ? "combo" : "horn");
    let cleared = 0;
    for (const ent of entities) {
      if (ent.kind === "hazard" && ent.clearable && !ent.resolved) {
        const dz = ent.z - distance;
        if (dz > 0 && dz < 220) { ent.scared = true; ent.resolved = true; cleared += 1; dodgesScored += 1; }
      }
    }
    const w = kind === "cycle" ? "TRING!" : "HONK!";
    showFloat(cleared > 0 ? `${w} CLEARED!` : `${w} ${w}`, cleared > 0 ? "#0f9d8a" : "#ffd95a");
  }

  function setInput(key, value) {
    if (key === "axis") { input.axis = value === null || value === undefined || value === false ? null : clamp(Number(value), -1, 1); return; }
    if (key === "action" && value && physics.actionType === "clear" && !input.action) triggerClearAction();
    input[key] = Boolean(value);
  }

  const keyMap = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "gas", w: "gas", W: "gas", ArrowDown: "brake", s: "brake", S: "brake", " ": "action" };
  function handleKeyDown(e) { const k = keyMap[e.key]; if (!k) return; if (e.key.startsWith("Arrow") || e.key === " ") e.preventDefault(); setInput(k, true); }
  function handleKeyUp(e) { const k = keyMap[e.key]; if (k) setInput(k, false); }

  function pointerSteer(e) {
    const r = canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    input.axis = clamp((nx * 0.9 - playerX) * 4, -1, 1);
  }
  const onPtrDown = (e) => { try { canvas.setPointerCapture(e.pointerId); } catch (_) {} pointerSteer(e); };
  const onPtrMove = (e) => { if (input.axis !== null) pointerSteer(e); };
  const onPtrEnd = () => { input.axis = null; };
  if (typeof window !== "undefined") {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("pointerdown", onPtrDown);
    canvas.addEventListener("pointermove", onPtrMove);
    canvas.addEventListener("pointerup", onPtrEnd);
    canvas.addEventListener("pointercancel", onPtrEnd);
  }

  function readPad() {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads || []) {
      if (!gp) continue;
      const a = gp.axes?.[0] || 0;
      return { axis: Math.abs(a) > 0.15 ? a : null, gas: Boolean(gp.buttons?.[7]?.pressed), brake: Boolean(gp.buttons?.[6]?.pressed || gp.buttons?.[1]?.pressed), action: Boolean(gp.buttons?.[0]?.pressed || gp.buttons?.[2]?.pressed) };
    }
    return { axis: null, gas: false, brake: false, action: false };
  }

  function computeSavedMinutes() {
    const raw = Math.floor(boostsCollected * 1.1 + dodgesScored * 0.65) - Math.floor(hits * 0.65);
    return Math.max(0, Math.min(6, raw));
  }

  function finish() {
    if (finishCalled) return;
    finishCalled = true;
    destroy();
    onComplete?.({ savedMinutes: computeSavedMinutes(), hits, boosts: boostsCollected, dodges: dodgesScored, clearUsed, distance: targetDistance });
  }

  // ---------- Vector sprites (rear view, origin = ground centre) ----------
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function shadow(w) { ctx.fillStyle = "rgba(0,0,0,0.32)"; ctx.beginPath(); ctx.ellipse(0, 3, w, w * 0.2, 0, 0, Math.PI * 2); ctx.fill(); }
  function wheel(x, y, r) { ctx.fillStyle = "#16161a"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#8a8f98"; ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, Math.PI * 2); ctx.fill(); }
  function tail(x, y, w, h, on) { ctx.fillStyle = on ? "#ff2a2a" : "#a01818"; rr(x, y, w, h, 2); ctx.fill(); if (on) { ctx.fillStyle = "rgba(255,40,40,0.35)"; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w * 1.2, 0, Math.PI * 2); ctx.fill(); } }
  function gloss(x, y, w, h) { ctx.fillStyle = "rgba(255,255,255,0.16)"; rr(x, y, w, h, 4); ctx.fill(); }

  function drawVehicle(k, brake, wob, color) {
    shadow(k === "bus" ? 40 : k === "walk" ? 16 : k === "cycle" || k === "bike" ? 18 : 30);
    if (k === "walk") {
      const ph = distance * 0.32, sw = Math.sin(ph) * 7;
      ctx.fillStyle = "#1c274a"; rr(-9, -26 + Math.max(0, sw) * 0.3, 7, 26 - Math.max(0, sw) * 0.3, 3); ctx.fill(); rr(2, -26 + Math.max(0, -sw) * 0.3, 7, 26 - Math.max(0, -sw) * 0.3, 3); ctx.fill();
      ctx.fillStyle = "#f8fafc"; rr(-10, -3 - Math.max(0, sw), 9, 5, 2); ctx.fill(); rr(1, -3 - Math.max(0, -sw), 9, 5, 2); ctx.fill();
      ctx.fillStyle = "#2aa6e0"; ctx.save(); ctx.translate(-14, -50); ctx.rotate(sw * 0.05); rr(-3, 0, 6, 22, 3); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(14, -50); ctx.rotate(-sw * 0.05); rr(-3, 0, 6, 22, 3); ctx.fill(); ctx.restore();
      ctx.fillStyle = "#38bdf8"; rr(-12, -56, 24, 32, 9); ctx.fill();
      ctx.fillStyle = "#ff6b35"; rr(-12, -54, 24, 26, 7); ctx.fill();
      ctx.strokeStyle = "#ffe66d"; ctx.lineWidth = 1.5; rr(-12, -54, 24, 26, 7); ctx.stroke();
      ctx.fillStyle = "#9a3412"; rr(-8, -46, 16, 9, 3); ctx.fill();
      ctx.fillStyle = "#e3ab7e"; ctx.beginPath(); ctx.arc(0, -63, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#190d29"; ctx.beginPath(); ctx.arc(0, -65, 8.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    } else if (k === "bus") {
      ctx.fillStyle = "#16161a"; rr(-34, -12, 14, 16, 3); ctx.fill(); rr(20, -12, 14, 16, 3); ctx.fill();
      ctx.fillStyle = color || "#e8402a"; rr(-38, -70, 76, 62, 6); ctx.fill();
      ctx.fillStyle = "#f4f4f0"; ctx.fillRect(-38, -40, 76, 8);
      ctx.fillStyle = "#9fd3e8"; rr(-30, -64, 60, 20, 3); ctx.fill();
      ctx.fillStyle = "#222"; ctx.fillRect(-30, -54, 60, 1.5);
      gloss(-36, -68, 72, 10);
      tail(-35, -26, 10, 7, brake); tail(25, -26, 10, 7, brake);
      ctx.fillStyle = "#fff"; rr(-11, -20, 22, 8, 1); ctx.fill();
    } else if (k === "cycle") {
      ctx.save(); ctx.rotate(wob * 0.5);
      wheel(0, -11, 11);
      ctx.fillStyle = "#2b2b30"; ctx.fillRect(-1.5, -40, 3, 30);
      ctx.fillStyle = "#2a6fdb"; rr(-9, -58, 18, 22, 6); ctx.fill();
      ctx.fillStyle = "#f1c27d"; ctx.beginPath(); ctx.arc(0, -66, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(0, -68, 7, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#d9d9df"; ctx.fillRect(-15, -50, 30, 3);
      tail(-2.5, -24, 5, 4, brake);
      ctx.restore();
    } else if (k === "scooty" || k === "bike") {
      ctx.save(); ctx.rotate(wob * 0.5);
      ctx.fillStyle = "#16161a"; rr(-4.5, -20, 9, 20, 3); ctx.fill();
      ctx.fillStyle = color || "#e23b78"; rr(-10, -30, 20, 12, 5); ctx.fill();
      ctx.fillStyle = color || "#e23b78"; rr(-17, -48, 34, 24, 10); ctx.fill();
      gloss(-14, -46, 28, 7);
      ctx.fillStyle = "#222"; rr(-14, -52, 28, 8, 4); ctx.fill();
      tail(-8, -40, 16, 5, brake);
      ctx.fillStyle = "#fff"; rr(-6, -34, 12, 5, 1); ctx.fill();
      ctx.fillStyle = "#2a6fdb"; rr(-12, -80, 24, 30, 9); ctx.fill();
      ctx.fillStyle = "#ff6b35"; rr(-10, -76, 20, 20, 6); ctx.fill();
      ctx.strokeStyle = "#ffe66d"; ctx.lineWidth = 1.2; rr(-10, -76, 20, 20, 6); ctx.stroke();
      ctx.fillStyle = "#2a6fdb"; ctx.save(); ctx.translate(-12, -76); ctx.rotate(0.9); rr(-3, 0, 6, 20, 3); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(12, -76); ctx.rotate(-0.9); rr(-3, 0, 6, 20, 3); ctx.fill(); ctx.restore();
      ctx.fillStyle = "#3b3b44"; ctx.fillRect(-24, -66, 48, 3);
      ctx.fillStyle = "#cfd4dc"; ctx.beginPath(); ctx.arc(-25, -72, 4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(25, -72, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f2c200"; ctx.beginPath(); ctx.arc(0, -88, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(-1.5, -97, 3, 12);
      ctx.restore();
    } else if (k === "car") {
      wheel(-21, -8, 8); wheel(21, -8, 8);
      ctx.fillStyle = color || "#2a6fdb"; rr(-27, -32, 54, 26, 8); ctx.fill();
      ctx.fillStyle = color || "#2a6fdb"; rr(-20, -50, 40, 24, 9); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.2)"; rr(-20, -50, 40, 24, 9); ctx.fill();
      ctx.fillStyle = "#9fd3e8"; rr(-16, -47, 32, 16, 5); ctx.fill();
      gloss(-24, -31, 48, 8);
      ctx.fillStyle = "#222"; rr(-28, -12, 56, 6, 3); ctx.fill();
      tail(-25, -26, 9, 6, brake); tail(16, -26, 9, 6, brake);
      ctx.fillStyle = "#fff"; rr(-9, -22, 18, 7, 1); ctx.fill();
    } else {
      wheel(-22, -9, 9); wheel(22, -9, 9);
      ctx.fillStyle = color || "#f2c200"; rr(-28, -46, 56, 38, 9); ctx.fill();
      ctx.fillStyle = "#1c1c1c"; rr(-31, -62, 62, 18, 9); ctx.fill();
      ctx.fillStyle = "#9fd3e8"; rr(-19, -42, 38, 14, 4); ctx.fill();
      gloss(-26, -45, 52, 8);
      tail(-26, -24, 8, 6, brake); tail(18, -24, 8, 6, brake);
      ctx.fillStyle = "#fff"; rr(-10, -18, 20, 8, 1); ctx.fill();
    }
  }

  function drawCow() {
    shadow(26);
    ctx.fillStyle = "#f3efe6"; rr(-20, -38, 40, 28, 10); ctx.fill();
    ctx.fillStyle = "#5a3b26"; ctx.beginPath(); ctx.ellipse(-7, -28, 8, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(10, -20, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e9e2d3"; ctx.fillRect(-16, -12, 6, 12); ctx.fillRect(10, -12, 6, 12);
    ctx.fillStyle = "#d9a3a3"; ctx.fillRect(-1.5, -34, 3, 14);
  }
  function drawDog() {
    shadow(14);
    ctx.fillStyle = "#a8743c"; rr(-9, -22, 18, 14, 6); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7a4f26"; ctx.fillRect(-9, -34, 4, 8); ctx.fillRect(5, -34, 4, 8);
    ctx.fillRect(-7, -9, 4, 9); ctx.fillRect(3, -9, 4, 9);
  }
  function drawHazard(ent) {
    const id = String(ent.id || "").toLowerCase();
    if (id.includes("cow")) drawCow();
    else if (id.includes("dog") || id.includes("sheru")) drawDog();
    else if (id.includes("pigeon")) {
      const fl = Math.sin(distance * 0.4) * 5;
      for (const [bx, by] of [[-18, -6], [4, -16], [20, -4]]) {
        ctx.fillStyle = "#8b95a5"; ctx.beginPath(); ctx.ellipse(bx, by, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#6b7585"; ctx.beginPath(); ctx.moveTo(bx - 4, by); ctx.lineTo(bx - 14, by - 8 - fl); ctx.lineTo(bx + 2, by - 3); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx + 4, by); ctx.lineTo(bx + 14, by - 8 + fl); ctx.lineTo(bx - 2, by - 3); ctx.fill();
        ctx.fillStyle = "#4b5563"; ctx.beginPath(); ctx.arc(bx, by - 7, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    else if (id.includes("breaker")) {
      ctx.fillStyle = "#f2c200"; rr(-34, -10, 68, 10, 4); ctx.fill();
      ctx.fillStyle = "#111"; for (let i = -30; i < 30; i += 12) ctx.fillRect(i, -10, 6, 10);
    }
    else if (id.includes("auto")) drawVehicle("auto", false, 0, "#2d9d78");
    else if (id.includes("pothole") || id.includes("puddle")) { ctx.fillStyle = "#2b2b2f"; ctx.beginPath(); ctx.ellipse(0, -2, 26, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    else { shadow(18); ctx.font = "40px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = "#000"; ctx.fillText(ent.icon || "⚠️", 0, 2); }
  }

  // ---------- Scenery ----------
  function drawSky(curve) {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
    sky.addColorStop(0, "#4c9be0"); sky.addColorStop(0.7, "#a9d8f2"); sky.addColorStop(1, "#fdebc8");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON);
    const sx = W * 0.72 - curve * 50;
    const sg = ctx.createRadialGradient(sx, 50, 4, sx, 50, 54);
    sg.addColorStop(0, "#fffbe0"); sg.addColorStop(0.35, "rgba(255,244,190,0.7)"); sg.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = sg; ctx.fillRect(sx - 60, 0, 120, 110);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 6; i += 1) {
      const cx = ((i * (W / 5) + distance * 0.05 - curve * 30) % (W + 140)) - 70, cy = 26 + (i % 3) * 22;
      ctx.beginPath(); ctx.ellipse(cx, cy, 30, 9, 0, 0, Math.PI * 2); ctx.ellipse(cx + 16, cy - 5, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#8fb3c9";
    ctx.beginPath(); ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, HORIZON - 26 - Math.sin((x - curve * 60) * 0.011) * 14 - Math.sin((x - curve * 60) * 0.027) * 6);
    ctx.lineTo(W, HORIZON); ctx.closePath(); ctx.fill();
    const shift = (-curve * 40) % 124;
    const cols = ["#9aa7b5", "#8896a6", "#a8b3bf"];
    for (let x = -124, n = 0; x < W + 124; x += 62, n += 1) {
      const bh = 22 + Math.abs(Math.sin(x * 0.13)) * 26;
      ctx.fillStyle = cols[n % 3]; ctx.fillRect(x + shift, HORIZON - bh, 50, bh);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x + shift + 8, HORIZON - bh + 8, 6, 7); ctx.fillRect(x + shift + 26, HORIZON - bh + 14, 6, 7);
    }
    ctx.fillStyle = "#6fa05a"; ctx.fillRect(0, HORIZON - 5, W, 8);
  }

  function drawRoad(curve) {
    const bands = 52;
    for (let i = 0; i < bands; i += 1) {
      const t0 = i / bands, t1 = (i + 1) / bands;
      const p0 = Math.pow(t0, 1.85), p1 = Math.pow(t1, 1.85);
      const y0 = HORIZON + p0 * (H - HORIZON), y1 = HORIZON + p1 * (H - HORIZON);
      const w0 = 30 + p0 * (RW - 30), w1 = 30 + p1 * (RW - 30);
      const cx0 = W * 0.5 + curve * Math.pow(1 - t0, 1.7) * 95 - playerX * 0.44 * w0;
      const cx1 = W * 0.5 + curve * Math.pow(1 - t1, 1.7) * 95 - playerX * 0.44 * w1;
      const stripe = ((Math.floor(distance * 0.095 + (1 - t0) * 14) % 2) + 2) % 2 === 0;

      ctx.fillStyle = stripe ? "#5e8c3a" : "#568034"; ctx.fillRect(0, y0, W, y1 - y0 + 1);
      const poly = (a0, a1, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx0 - a0, y0); ctx.lineTo(cx0 + a0, y0); ctx.lineTo(cx1 + a1, y1 + 1); ctx.lineTo(cx1 - a1, y1 + 1); ctx.closePath(); ctx.fill(); };
      poly(w0 * 0.6, w1 * 0.6, stripe ? "#8d7f5c" : "#837655");
      poly(w0 * 0.54, w1 * 0.54, stripe ? "#d94a3a" : "#f1f1ee");
      poly(w0 * 0.5, w1 * 0.5, stripe ? "#46464b" : "#404045");
      poly(w0 * 0.47, w1 * 0.47, stripe ? "#4b4b50" : "#454549");
      ctx.fillStyle = "#f2f2f2";
      for (const sd of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(cx0 + sd * w0 * 0.44, y0); ctx.lineTo(cx0 + sd * w0 * 0.452, y0); ctx.lineTo(cx1 + sd * w1 * 0.452, y1 + 1); ctx.lineTo(cx1 + sd * w1 * 0.44, y1 + 1); ctx.fill();
      }
      if (stripe) {
        const l0 = Math.max(1.2, w0 * 0.012), l1 = Math.max(1.6, w1 * 0.012);
        ctx.fillStyle = "#f4f4f0"; ctx.beginPath(); ctx.moveTo(cx0 - l0, y0); ctx.lineTo(cx0 + l0, y0); ctx.lineTo(cx1 + l1, y1 + 1); ctx.lineTo(cx1 - l1, y1 + 1); ctx.fill();
      }
    }
  }

  function drawTree(x, y, s) {
    ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.beginPath(); ctx.ellipse(x, y, s * 0.3, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5b3a1e"; ctx.fillRect(x - s * 0.05, y - s * 0.5, s * 0.1, s * 0.5);
    ctx.fillStyle = "#2f6b2a"; ctx.beginPath(); ctx.arc(x, y - s * 0.72, s * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3f8a37"; ctx.beginPath(); ctx.arc(x - s * 0.1, y - s * 0.8, s * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  function drawShop(x, y, s, hue, side) {
    const w = s * 0.95, h = s * 0.8;
    ctx.fillStyle = hue; ctx.fillRect(x - w / 2, y - h, w, h);
    ctx.fillStyle = "#e8e2d0"; ctx.fillRect(x - w / 2, y - h, w, h * 0.12);
    ctx.fillStyle = "#35495e"; ctx.fillRect(x - w * 0.34, y - h * 0.62, w * 0.68, h * 0.4);
    ctx.fillStyle = side < 0 ? "#d9534f" : "#2d9d78"; ctx.fillRect(x - w / 2, y - h * 0.72, w, h * 0.1);
  }
  function drawLamp(x, y, s, dir) {
    // dir mirrors the arm only; sizes stay positive (ellipse throws on a negative radius).
    ctx.fillStyle = "#4b5563"; ctx.fillRect(x - s * 0.02, y - s * 0.9, s * 0.04, s * 0.9);
    ctx.fillRect(x - s * 0.02, y - s * 0.9, dir * s * 0.2, s * 0.03);
    ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.ellipse(x + dir * s * 0.18, y - s * 0.88, s * 0.06, s * 0.025, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawBoard(x, y, s, h) {
    ctx.fillStyle = "#4b5563"; ctx.fillRect(x - s * 0.22, y - s * 0.55, s * 0.03, s * 0.55); ctx.fillRect(x + s * 0.19, y - s * 0.55, s * 0.03, s * 0.55);
    ctx.fillStyle = h < 0.85 ? "#ff6b35" : "#2dd4bf"; ctx.fillRect(x - s * 0.3, y - s * 0.95, s * 0.6, s * 0.4);
    ctx.fillStyle = "#fff"; ctx.fillRect(x - s * 0.24, y - s * 0.85, s * 0.48, s * 0.06); ctx.fillRect(x - s * 0.24, y - s * 0.72, s * 0.3, s * 0.05);
  }
  function drawBush(x, y, s) {
    ctx.fillStyle = "#3a7d34"; ctx.beginPath(); ctx.ellipse(x, y - s * 0.1, s * 0.22, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a9a42"; ctx.beginPath(); ctx.ellipse(x - s * 0.06, y - s * 0.16, s * 0.12, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawScenery(curve) {
    const STEP = 26;
    const first = Math.floor(distance / STEP) + 1;
    for (let k = first + Math.ceil(VIEW / STEP); k >= first; k -= 1) {
      const dz = k * STEP - distance;
      if (dz <= 2 || dz >= VIEW) continue;
      const pr = project(dz, curve);
      const s = (6 + pr.p * 95) * UNIT;
      for (const side of [-1, 1]) {
        const h = hash(k * 2 + (side > 0 ? 1 : 0));
        const type = h < 0.42 ? "tree" : h < 0.62 ? "shop" : h < 0.78 ? "lamp" : h < 0.9 ? "board" : "bush";
        const off = type === "lamp" ? 0.62 : 0.68 + h * 0.3;
        const x = pr.cx - playerX * 0.44 * pr.w + side * pr.w * off;
        if (type === "tree") drawTree(x, pr.y, s);
        else if (type === "shop") drawShop(x, pr.y, s, ["#d8b88a", "#c9d6df", "#e3c4c0"][Math.floor(h * 30) % 3], side);
        else if (type === "lamp") drawLamp(x, pr.y, s, side < 0 ? 1 : -1);
        else if (type === "board") drawBoard(x, pr.y, s, h);
        else drawBush(x, pr.y, s);
      }
    }
  }

  function drawHaze() {
    const g = ctx.createLinearGradient(0, HORIZON - 14, 0, HORIZON + 60);
    g.addColorStop(0, "rgba(253,235,200,0)"); g.addColorStop(0.25, "rgba(253,235,200,0.55)"); g.addColorStop(1, "rgba(253,235,200,0)");
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON - 14, W, 74);
  }

  function drawGate(curve, rem) {
    if (rem > VIEW - 10 || rem < 4) return;
    const pr = project(rem, curve), x = screenX(pr, 0), hw = pr.w * 0.56, ht = (24 + pr.p * 120) * UNIT;
    ctx.fillStyle = "#e8e2d0"; ctx.fillRect(x - hw - ht * 0.08, pr.y - ht, ht * 0.16, ht); ctx.fillRect(x + hw - ht * 0.08, pr.y - ht, ht * 0.16, ht);
    ctx.fillStyle = "#b8442f"; ctx.fillRect(x - hw - ht * 0.1, pr.y - ht * 1.2, hw * 2 + ht * 0.2, ht * 0.22);
    if (ht > 40) { ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(ht * 0.14)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("COLLEGE", x, pr.y - ht * 1.09); }
  }

  function drawEntities(curve) {
    const visible = entities.filter((e) => { const dz = e.z - distance; return dz > 2 && dz < VIEW && (e.kind === "traffic" || !e.resolved || e.scared); }).sort((a, b) => b.z - a.z);
    for (const ent of visible) {
      const pr = project(ent.z - distance, curve);
      const off = ent.scared ? (ent.x >= 0 ? 0.85 : -0.85) : 0;
      const sc = (0.2 + pr.p * 0.95) * UNIT;
      ctx.save(); ctx.translate(screenX(pr, ent.x + off), pr.y); ctx.scale(sc, sc);
      if (ent.kind === "boost") {
        ctx.fillStyle = "rgba(255,214,64,0.35)"; ctx.beginPath(); ctx.ellipse(0, 0, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffc400"; ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(4, -48); ctx.lineTo(-12, -22); ctx.lineTo(-1, -22); ctx.lineTo(-6, -2); ctx.lineTo(14, -30); ctx.lineTo(3, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (ent.kind === "traffic") drawVehicle(ent.type, false, 0, ent.color);
      else drawHazard(ent);
      ctx.restore();
    }
  }

  function drawPlayer() {
    const px = W * 0.5 + clamp(steerVel, -1.5, 1.5) * 6;
    const py = H - 14 + Math.sin(distance * 0.22) * (boostActive ? 1.6 : 0.8);
    const tilt = clamp(steerVel * 0.06, -0.12, 0.12);
    const sc = 1.35 * clamp(UNIT, 1, 1.3);
    if (bellWave > 0.02) {
      ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${bellWave.toFixed(2)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py - 30, 24 + (1 - bellWave) * 140, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (!reducedMotion && speed > physics.topSpeed * 0.8) {
      ctx.save(); ctx.strokeStyle = boostActive ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.2)"; ctx.lineWidth = 1.5;
      for (let i = 0; i < 12; i += 1) {
        const lx = (i * (W / 11) + distance * 4) % W, ly = 190 + ((i * 37) % 120);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + (lx < W / 2 ? -10 : 10), ly + 26); ctx.stroke();
      }
      ctx.restore();
    }
    for (const d of dust) { ctx.fillStyle = `rgba(190,170,130,${Math.max(0, d.life).toFixed(2)})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(px, py); ctx.rotate(tilt); ctx.scale(sc, sc);
    if (boostActive) { ctx.fillStyle = "rgba(255,170,60,0.3)"; ctx.beginPath(); ctx.arc(0, -30, 44, 0, Math.PI * 2); ctx.fill(); }
    drawVehicle(kind, brakeOn, steerVel * 0.08);
    ctx.restore();
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.32)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  function drawSpeedo() {
    ctx.save();
    ctx.fillStyle = "rgba(15,20,35,0.78)"; ctx.beginPath(); ctx.roundRect(12, H - 52, 104, 40, 10); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 20px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.fillText(String(Math.round(speed * 0.42)), 22, H - 26);
    ctx.font = "800 9px system-ui, sans-serif"; ctx.fillStyle = "#9fb4c9"; ctx.fillText("km/h", 62, H - 26);
    ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(22, H - 20, 84, 4);
    ctx.fillStyle = boostEnergy > 25 ? "#2dd4bf" : "#ff5c7c"; ctx.fillRect(22, H - 20, 84 * (boostEnergy / 100), 4);
    ctx.restore();
  }

  function drawMiniMap() {
    const mx = W - 90, my = 12, mw = 78, mh = 54, progress = clamp(distance / targetDistance, 0, 1);
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.88)"; ctx.strokeStyle = "rgba(40,60,80,0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#555a63"; ctx.lineWidth = 3; ctx.beginPath();
    const x0 = mx + 12, y0 = my + mh - 12, x1 = mx + mw - 12, y1 = my + 12;
    ctx.moveTo(x0, y0); ctx.bezierCurveTo(mx + 34, my + mh - 10, mx + 44, my + 14, x1, y1); ctx.stroke();
    const dx = x0 + (x1 - x0) * progress, dy = y0 + (y1 - y0) * progress + Math.sin(progress * Math.PI * 2) * 5;
    ctx.fillStyle = "#e8402a"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(dx, dy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#34495e"; ctx.font = "800 8px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.fillText("HOME", mx + 6, my + mh - 3);
    ctx.textAlign = "right"; ctx.fillText("GATE", mx + mw - 6, my + 10);
    ctx.restore();
  }

  function frame(ts) {
    const dt = clamp((ts - lastTs) / 1000, 0.001, 0.05);
    lastTs = ts;
    const pad = readPad();
    const gas = input.gas || pad.gas, brake = input.brake || pad.brake, actionHeld = input.action || pad.action;
    brakeOn = brake;
    if (physics.actionType === "clear" && pad.action && !padPrevAction) triggerClearAction();
    padPrevAction = pad.action;

    boostActive = physics.actionType === "boost" && actionHeld && boostEnergy > 4;
    boostEnergy = boostActive ? Math.max(0, boostEnergy - dt * 36) : Math.min(100, boostEnergy + dt * 18);

    const offRoad = Math.abs(playerX) > 0.85 ? 0.85 : 1;
    const baseCruise = brake ? physics.topSpeed * 0.35 : gas ? physics.topSpeed : physics.topSpeed * 0.8;
    const targetSpeed = (boostActive ? physics.boostSpeed : baseCruise) * offRoad;
    speed += (targetSpeed - speed) * Math.min(1, dt * (physics.accel / 45) * (brake ? 2 : 1));

    const curve = getCurveAt(distance);
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const steerIn = input.axis !== null ? input.axis : pad.axis !== null ? pad.axis : steerDir;
    const grip = 0.6 + 0.4 * Math.min(1.3, speed / physics.topSpeed);
    steerVel += (steerIn * physics.handling * grip - steerVel) * Math.min(1, dt * (steerIn === 0 ? 10 : 7));
    playerX = clamp(playerX + steerVel * dt - curve * 0.14 * (speed / physics.topSpeed) * dt, -0.92, 0.92);

    distance += speed * dt;
    if (bellWave > 0) bellWave = Math.max(0, bellWave - dt * 2.4);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 3);
    if (floatingText) { floatingText.life -= dt; if (floatingText.life <= 0) floatingText = null; }
    if (!reducedMotion && Math.abs(playerX) > 0.8 && dust.length < 40) dust.push({ x: W * 0.5 + (Math.random() - 0.5) * 50, y: H - 12, r: 3 + Math.random() * 4, life: 0.6 });
    for (const d of dust) { d.life -= dt; d.y -= dt * 30; d.r += dt * 8; }
    dust = dust.filter((d) => d.life > 0);

    for (const ent of entities) {
      if (ent.kind === "traffic") ent.z += ent.v * dt;
      if (ent.resolved) continue;
      const dz = ent.z - distance;
      if (dz <= 8 && dz >= -10) {
        if (Math.abs(playerX - ent.x) < ent.width + 0.14) {
          ent.resolved = true;
          if (ent.kind === "boost") {
            boostsCollected += 1; speed = Math.min(physics.boostSpeed, speed + 35); boostEnergy = Math.min(100, boostEnergy + 30);
            onEventSfx?.("coin"); showFloat("BOOST! +SPEED", "#ffb300");
          } else {
            hits += 1; speed = Math.max(45, speed * (1 - ent.hitPenalty));
            shakeTimer = reducedMotion ? 0 : 0.25; hitFlash = 0.7;
            onEventSfx?.(ent.id === "cow" ? "bark" : "error"); showFloat(`OOPS! ${ent.label ?? ""}`, "#ff5c7c");
          }
        } else if (ent.kind !== "boost" && dz < 0) { ent.resolved = true; dodgesScored += 1; }
      } else if (dz < -12) ent.resolved = true;
    }

    baseTransform();
    ctx.save();
    if (shakeTimer > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    const rem = Math.max(0, Math.round(targetDistance - distance));
    drawSky(curve); drawRoad(curve); drawScenery(curve); drawHaze(); drawGate(curve, targetDistance - distance); drawEntities(curve); drawPlayer(); drawVignette(); drawSpeedo(); drawMiniMap();
    if (hitFlash > 0) { ctx.fillStyle = `rgba(255,59,92,${(hitFlash * 0.28).toFixed(2)})`; ctx.fillRect(0, 0, W, H); }
    if (floatingText) {
      ctx.font = "900 22px 'Trebuchet MS', system-ui, sans-serif"; ctx.textAlign = "center"; ctx.lineJoin = "round";
      ctx.strokeStyle = "#1b2a3a"; ctx.lineWidth = 5; ctx.fillStyle = floatingText.color;
      const fy = 112 - (0.9 - floatingText.life) * 28;
      ctx.strokeText(floatingText.text, W * 0.5, fy); ctx.fillText(floatingText.text, W * 0.5, fy);
    }
    if (rem <= 180) {
      ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.strokeStyle = "#e8402a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(W * 0.5 - 80, 12, 160, 28, 14); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1b2a3a"; ctx.font = "900 13px system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🏫 COLLEGE GATE AHEAD!", W * 0.5, 31);
    }
    ctx.restore();

    if (ts - lastHudEmit > 90) {
      lastHudEmit = ts;
      onHudUpdate?.({ remaining: rem, progress: clamp(distance / targetDistance, 0, 1), speedKmh: Math.round(speed * 0.42), savedMinutes: computeSavedMinutes(), boostEnergy: Math.round(boostEnergy), hits });
    }
    if (distance >= targetDistance) { finish(); return; }
    rafId = requestAnimationFrame(frame);
  }

  function destroy() {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      canvas.removeEventListener("pointerdown", onPtrDown);
      canvas.removeEventListener("pointermove", onPtrMove);
      canvas.removeEventListener("pointerup", onPtrEnd);
      canvas.removeEventListener("pointercancel", onPtrEnd);
    }
  }

  rafId = requestAnimationFrame(frame);
  return { setInput, triggerClearAction, skip: finish, destroy };
}

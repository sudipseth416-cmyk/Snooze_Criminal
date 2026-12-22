// Pure HTML5 Canvas 2.5D Neon Mohalla Commute Racer (Slow Roads / OutRun perspective).
// Zero external dependencies, zero copyrighted assets, 60 FPS on mobile & desktop.

export function createCommuteRacer({
  canvas,
  travelOption,
  hazards = [],
  onHudUpdate,
  onEventSfx,
  onComplete,
}) {
  const ctx = canvas.getContext("2d");
  const physics = travelOption?.physics || {
    topSpeed: 120,
    boostSpeed: 165,
    accel: 120,
    handling: 1.9,
    actionLabel: "BOOST",
    actionIcon: "⚡",
    actionType: "boost",
    distance: 1100,
    accent: "#2dd4bf",
  };
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const targetDistance = physics.distance;
  const W = 400;
  const H = 360;
  canvas.width = W;
  canvas.height = H;

  const input = { left: false, right: false, gas: false, action: false };
  let playerX = 0; // -1..1 across tarmac
  let speed = physics.topSpeed * 0.55; // auto-cruise baseline so nobody ever stalls
  let distance = 0;
  let boostEnergy = 100;
  let boostActive = false;
  let bellWave = 0; // 0..1 ring pulse for bell/horn clear
  let shakeTimer = 0;
  let hitFlash = 0;
  let hits = 0;
  let boostsCollected = 0;
  let dodgesScored = 0;
  let clearUsed = 0;
  let curvePhase = 0;
  let finishCalled = false;
  let rafId = null;
  let lastTs = performance.now();
  let lastHudEmit = 0;
  let spawnCursor = 160;
  let entities = [];
  let floatingText = null; // { text, color, life }

  function pickHazard() {
    if (!hazards.length) {
      return { id: "cow", icon: "🐄", clearable: true, hitPenalty: 0.4, width: 0.24 };
    }
    return hazards[Math.floor(Math.random() * hazards.length)];
  }

  function populateEntities() {
    while (spawnCursor < targetDistance - 70) {
      const isBoost = Math.random() < 0.34;
      if (isBoost) {
        entities.push({
          kind: "boost",
          z: spawnCursor,
          x: (Math.random() * 1.4 - 0.7),
          icon: "⚡",
          width: 0.28,
          resolved: false,
        });
      } else {
        const hz = pickHazard();
        entities.push({
          kind: "hazard",
          z: spawnCursor,
          x: (Math.random() * 1.5 - 0.75),
          icon: hz.icon,
          label: hz.label,
          clearable: Boolean(hz.clearable),
          hitPenalty: hz.hitPenalty ?? 0.4,
          width: hz.width ?? 0.24,
          resolved: false,
          scared: false,
        });
      }
      spawnCursor += 95 + Math.random() * 65;
    }
  }
  populateEntities();

  function getCurveAt(z) {
    if (reducedMotion) return 0;
    return Math.sin(z * 0.0042) * 0.65 + Math.sin(z * 0.0095) * 0.28;
  }

  function showFloat(text, color = "#ffd95a") {
    floatingText = { text, color, life: 0.9 };
  }

  function triggerClearAction() {
    if (bellWave > 0.2) return;
    bellWave = 1;
    clearUsed += 1;
    onEventSfx?.(travelOption?.id === "cycle" ? "combo" : "horn");
    let cleared = 0;
    for (const ent of entities) {
      if (ent.kind === "hazard" && ent.clearable && !ent.resolved) {
        const dz = ent.z - distance;
        if (dz > 0 && dz < 220) {
          ent.scared = true;
          ent.resolved = true;
          cleared += 1;
          dodgesScored += 1;
        }
      }
    }
    if (cleared > 0) {
      showFloat(travelOption?.id === "cycle" ? "TRING! CLEARED!" : "HONK! CLEARED!", "#2dd4bf");
    } else {
      showFloat(travelOption?.id === "cycle" ? "TRING! TRING!" : "HONK! HONK!", "#ffd95a");
    }
  }

  function setInput(key, value) {
    if (key === "action" && value && physics.actionType === "clear" && !input.action) {
      triggerClearAction();
    }
    input[key] = Boolean(value);
  }

  function handleKeyDown(e) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
      e.preventDefault();
    }
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") setInput("left", true);
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") setInput("right", true);
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") setInput("gas", true);
    if (e.key === " ") setInput("action", true);
  }

  function handleKeyUp(e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") setInput("left", false);
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") setInput("right", false);
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") setInput("gas", false);
    if (e.key === " ") setInput("action", false);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
  }

  function computeSavedMinutes() {
    const raw = Math.floor(boostsCollected * 1.1 + dodgesScored * 0.65) - Math.floor(hits * 0.65);
    return Math.max(0, Math.min(6, raw));
  }

  function finish() {
    if (finishCalled) return;
    finishCalled = true;
    destroy();
    onComplete?.({
      savedMinutes: computeSavedMinutes(),
      hits,
      boosts: boostsCollected,
      dodges: dodgesScored,
      clearUsed,
      distance: targetDistance,
    });
  }

  function drawSkyAndSun(curveOffset) {
    const horizonY = 148;
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, "#120726");
    sky.addColorStop(0.45, "#4a175d");
    sky.addColorStop(0.82, "#c22f6c");
    sky.addColorStop(1, "#ff8b38");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY);

    // Stars
    ctx.fillStyle = "rgba(255,248,220,0.75)";
    for (let i = 0; i < 14; i += 1) {
      const sx = ((i * 73 + 29) % W);
      const sy = ((i * 37 + 14) % 72);
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 1.6 : 1), 0, Math.PI * 2);
      ctx.fill();
    }

    // Slatted sunset sun (shifts gently with road curve like Slow Roads / OutRun!)
    const sunX = W * 0.5 - curveOffset * 58;
    const sunY = 114;
    const sunR = 46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const sg = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sg.addColorStop(0, "#fff8b8");
    sg.addColorStop(0.55, "#ff9933");
    sg.addColorStop(1, "#ff3d9a");
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    ctx.fillStyle = "rgba(110, 26, 86, 0.52)";
    for (let y = sunY + 6; y < sunY + sunR; y += 9) {
      ctx.fillRect(sunX - sunR, y, sunR * 2, 3.2);
    }
    ctx.restore();

    // Distant Mohalla skyline silhouette
    ctx.fillStyle = "#240e3b";
    const shift = (-curveOffset * 40) % 120;
    for (let x = -120; x < W + 120; x += 62) {
      const bx = x + shift;
      const bh = 22 + Math.abs(Math.sin(x * 0.13)) * 28;
      ctx.fillRect(bx, horizonY - bh, 50, bh);
      // Warm little windows
      ctx.fillStyle = "rgba(255,217,90,0.45)";
      ctx.fillRect(bx + 8, horizonY - bh + 8, 6, 7);
      ctx.fillRect(bx + 26, horizonY - bh + 12, 6, 7);
      ctx.fillStyle = "#240e3b";
    }
  }

  function drawRoad(curveVal) {
    const horizonY = 148;
    const bands = 42;
    const maxW = W * 0.94;
    const minW = 30;

    for (let i = 0; i < bands; i += 1) {
      const t0 = i / bands;
      const t1 = (i + 1) / bands;
      // Perspective non-linear spacing
      const p0 = Math.pow(t0, 1.85);
      const p1 = Math.pow(t1, 1.85);
      const y0 = horizonY + p0 * (H - horizonY);
      const y1 = horizonY + p1 * (H - horizonY);
      const w0 = minW + p0 * (maxW - minW);
      const w1 = minW + p1 * (maxW - minW);
      const curve0 = curveVal * Math.pow(1 - t0, 1.7) * 95;
      const curve1 = curveVal * Math.pow(1 - t1, 1.7) * 95;
      const cx0 = W * 0.5 + curve0;
      const cx1 = W * 0.5 + curve1;

      const stripe = Math.floor(distance * 0.095 + (1 - t0) * 14) % 2 === 0;

      // Ground shoulders (deep purple neon grass / mohalla sidewalk)
      ctx.fillStyle = stripe ? "#210e3b" : "#1a0b30";
      ctx.fillRect(0, y0, W, y1 - y0 + 1);

      // Curb glow
      const curb0 = w0 * 0.54;
      const curb1 = w1 * 0.54;
      ctx.fillStyle = stripe ? "#ff4fa3" : "#2dd4bf";
      ctx.beginPath();
      ctx.moveTo(cx0 - curb0, y0);
      ctx.lineTo(cx0 + curb0, y0);
      ctx.lineTo(cx1 + curb1, y1 + 1);
      ctx.lineTo(cx1 - curb1, y1 + 1);
      ctx.closePath();
      ctx.fill();

      // Tarmac road surface
      ctx.fillStyle = stripe ? "#2b2340" : "#231b36";
      ctx.beginPath();
      ctx.moveTo(cx0 - w0 * 0.5, y0);
      ctx.lineTo(cx0 + w0 * 0.5, y0);
      ctx.lineTo(cx1 + w1 * 0.5, y1 + 1);
      ctx.lineTo(cx1 - w1 * 0.5, y1 + 1);
      ctx.closePath();
      ctx.fill();

      // Center dashed lane line
      if (stripe) {
        const lw0 = Math.max(1.5, w0 * 0.025);
        const lw1 = Math.max(2, w1 * 0.025);
        ctx.fillStyle = "#ffd95a";
        ctx.beginPath();
        ctx.moveTo(cx0 - lw0, y0);
        ctx.lineTo(cx0 + lw0, y0);
        ctx.lineTo(cx1 + lw1, y1 + 1);
        ctx.lineTo(cx1 - lw1, y1 + 1);
        ctx.closePath();
        ctx.fill();
      }

      // Roadside palms & neon street lamps
      if (i % 7 === 3 && stripe) {
        const lampSize = 6 + p1 * 34;
        for (const side of [-1, 1]) {
          const lx = cx1 + side * (w1 * 0.62);
          ctx.fillStyle = "#160726";
          ctx.fillRect(lx - lampSize * 0.08, y1 - lampSize * 1.4, Math.max(2, lampSize * 0.16), lampSize * 1.4);
          ctx.fillStyle = side === -1 ? "#ffd95a" : "#2dd4bf";
          ctx.beginPath();
          ctx.arc(lx, y1 - lampSize * 1.42, Math.max(2.2, lampSize * 0.2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawEntities(curveVal) {
    const horizonY = 148;
    const viewRange = 220;
    const visible = entities
      .filter((e) => {
        const dz = e.z - distance;
        return dz > 2 && dz < viewRange && (!e.resolved || e.scared);
      })
      .sort((a, b) => b.z - a.z);

    for (const ent of visible) {
      const dz = ent.z - distance;
      const t = 1 - dz / viewRange;
      const p = Math.pow(t, 1.85);
      const y = horizonY + p * (H - horizonY);
      const roadW = 30 + p * (W * 0.94 - 30);
      const cx = W * 0.5 + curveVal * Math.pow(1 - t, 1.7) * 95;
      const scaredOffset = ent.scared ? (ent.x >= 0 ? 0.85 : -0.85) : 0;
      const ex = cx + (ent.x + scaredOffset) * (roadW * 0.44);
      const scale = 0.28 + p * 1.15;

      if (ent.kind === "boost") {
        ctx.save();
        ctx.translate(ex, y);
        ctx.fillStyle = "rgba(45, 212, 191, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 26 * scale, 10 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `900 ${Math.max(12, Math.round(28 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⚡", 0, -4 * scale);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(ex, y);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 2 * scale, 22 * scale, 6 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `900 ${Math.max(12, Math.round(36 * scale))}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(ent.icon, 0, 2 * scale);
        ctx.restore();
      }
    }
  }

  function drawPlayer() {
    const px = W * 0.5 + playerX * (W * 0.36);
    const py = H - 36 + Math.sin(distance * 0.22) * (boostActive ? 3.5 : 1.8);
    const tilt = (input.right ? 0.14 : input.left ? -0.14 : 0);

    // Bell / Horn neon ring wave
    if (bellWave > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(45, 212, 191, ${bellWave.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(px, py - 24, 24 + (1 - bellWave) * 140, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Boost neon exhaust / speed lines
    if (boostActive && !reducedMotion) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 217, 90, 0.45)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i += 1) {
        const lx = ((i * 68 + distance * 3) % W);
        ctx.beginPath();
        ctx.moveTo(lx, 170 + (i % 3) * 40);
        ctx.lineTo(lx + (lx < W / 2 ? -18 : 18), 255 + (i % 3) * 35);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 12, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boost aura
    if (boostActive) {
      ctx.fillStyle = "rgba(255, 140, 59, 0.35)";
      ctx.beginPath();
      ctx.arc(0, -14, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = "900 50px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.scale(-1, 1); // face right / forward visually
    ctx.fillText(travelOption?.icon || "🛵", 0, -14);
    ctx.restore();
  }

  function drawMiniMap() {
    const mx = W - 90;
    const my = 12;
    const mw = 78;
    const mh = 54;
    const progress = Math.max(0, Math.min(1, distance / targetDistance));

    ctx.save();
    ctx.fillStyle = "rgba(18, 9, 36, 0.85)";
    ctx.strokeStyle = "rgba(45, 212, 191, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();

    // Winding road curve matching Slow Roads vibe
    ctx.strokeStyle = "#ff4fa3";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const x0 = mx + 12;
    const y0 = my + mh - 12;
    const x1 = mx + mw - 12;
    const y1 = my + 12;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(mx + 34, my + mh - 10, mx + 44, my + 14, x1, y1);
    ctx.stroke();

    // Rider live dot interpolated along bezier-ish path
    const dotX = x0 + (x1 - x0) * progress;
    const dotY = y0 + (y1 - y0) * progress + Math.sin(progress * Math.PI * 2) * 5;
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#ffd95a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9de8df";
    ctx.font = "800 8px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("HOME", mx + 6, my + mh - 3);
    ctx.fillStyle = "#ffd95a";
    ctx.textAlign = "right";
    ctx.fillText("GATE", mx + mw - 6, my + 10);
    ctx.restore();
  }

  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    // Speed & Boost physics
    const wantsBoost = physics.actionType === "boost" && input.action && boostEnergy > 4;
    boostActive = wantsBoost;
    if (wantsBoost) {
      boostEnergy = Math.max(0, boostEnergy - dt * 36);
    } else {
      boostEnergy = Math.min(100, boostEnergy + dt * 18);
    }

    const baseCruise = input.gas ? physics.topSpeed : physics.topSpeed * 0.72;
    const targetSpeed = boostActive ? physics.boostSpeed : baseCruise;
    speed += (targetSpeed - speed) * Math.min(1, dt * (physics.accel / 45));

    // Steering + mild road drift from curve
    const curveVal = getCurveAt(distance);
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    playerX += steerDir * physics.handling * dt;
    playerX -= curveVal * 0.14 * dt;
    playerX = Math.max(-0.92, Math.min(0.92, playerX));

    distance += speed * dt;
    curvePhase += dt;
    if (bellWave > 0) bellWave = Math.max(0, bellWave - dt * 2.4);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt * 3);
    if (floatingText) {
      floatingText.life -= dt;
      if (floatingText.life <= 0) floatingText = null;
    }

    // Collisions
    for (const ent of entities) {
      if (ent.resolved) continue;
      const dz = ent.z - distance;
      if (dz <= 8 && dz >= -10) {
        const dx = Math.abs(playerX - ent.x);
        if (dx < ent.width + 0.14) {
          ent.resolved = true;
          if (ent.kind === "boost") {
            boostsCollected += 1;
            speed = Math.min(physics.boostSpeed, speed + 35);
            boostEnergy = Math.min(100, boostEnergy + 30);
            onEventSfx?.("coin");
            showFloat("BOOST! +SPEED", "#2dd4bf");
          } else {
            hits += 1;
            speed = Math.max(45, speed * (1 - ent.hitPenalty));
            shakeTimer = reducedMotion ? 0 : 0.25;
            hitFlash = 0.7;
            onEventSfx?.(ent.id === "cow" ? "bark" : "error");
            showFloat(`OOPS! ${ent.label}`, "#ff5c7c");
          }
        } else if (ent.kind === "hazard" && dz < 0) {
          ent.resolved = true;
          dodgesScored += 1;
        }
      } else if (dz < -12) {
        ent.resolved = true;
      }
    }

    // Render frame
    ctx.save();
    if (shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    }
    drawSkyAndSun(curveVal);
    drawRoad(curveVal);
    drawEntities(curveVal);
    drawPlayer();
    drawMiniMap();

    // Hit flash tint
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 59, 92, ${(hitFlash * 0.28).toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Floating event text
    if (floatingText) {
      ctx.fillStyle = floatingText.color;
      ctx.font = "900 22px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#120726";
      ctx.lineWidth = 4;
      const fy = 112 - (0.9 - floatingText.life) * 28;
      ctx.strokeText(floatingText.text, W * 0.5, fy);
      ctx.fillText(floatingText.text, W * 0.5, fy);
    }

    // College Gate horizon banner in final 120m
    const rem = Math.max(0, Math.round(targetDistance - distance));
    if (rem <= 180) {
      ctx.fillStyle = "rgba(18, 9, 36, 0.86)";
      ctx.strokeStyle = "#ffd95a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - 78, 12, 156, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd95a";
      ctx.font = "900 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🏫 COLLEGE GATE AHEAD!", W * 0.5, 31);
    }
    ctx.restore();

    if (ts - lastHudEmit > 90) {
      lastHudEmit = ts;
      onHudUpdate?.({
        remaining: rem,
        progress: Math.max(0, Math.min(1, distance / targetDistance)),
        speedKmh: Math.round(speed * 0.42),
        savedMinutes: computeSavedMinutes(),
        boostEnergy: Math.round(boostEnergy),
        hits,
      });
    }

    if (distance >= targetDistance) {
      finish();
      return;
    }

    rafId = requestAnimationFrame(frame);
  }

  function destroy() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    }
  }

  rafId = requestAnimationFrame(frame);

  return {
    setInput,
    triggerClearAction,
    skip: finish,
    destroy,
  };
}

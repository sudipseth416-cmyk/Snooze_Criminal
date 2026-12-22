// Walkable character for the room scene. Attaches to the rendered room SVG without touching game logic.
// Walk: joystick / WASD / arrows / gamepad / tap the floor. Shift = run. Near an object press E / Enter / Space (or the button).
const SPOTS = {
  bathroom: { x: 55, y: 245 },
  bed: { x: 160, y: 270 },
  stove: { x: 137, y: 232 },
  desk: { x: 266, y: 262 },
  dustbin: { x: 262, y: 292 },
  door: { x: 322, y: 262 },
};
const BOUNDS = { minX: 24, maxX: 336, minY: 228, maxY: 305 };
const NEAR = 58;
const SPEED = 120;
const RUN = 1.6;
const SCALE = 1.1;
const START = { x: 182, y: 260 };

const pos = { x: START.x, y: START.y };
const vel = { x: 0, y: 0 };
const joyVec = { x: 0, y: 0 };
const keys = new Set();
const seen = new WeakSet();
const finePointer = window.matchMedia("(pointer: fine)").matches;
let facing = 1;
let phase = 0;
let tapTarget = null;
let pendingSpot = null;
let current = null;
let lastInteract = 0;
let padPrevAction = false;
let lastTs = performance.now();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function injectStyle() {
  if (document.getElementById("walker-style")) return;
  const st = document.createElement("style");
  st.id = "walker-style";
  st.textContent = `
    .room-stage{position:relative}
    .walk-ui{position:absolute;inset:0;pointer-events:none;z-index:5}
    .walk-joy{position:absolute;left:10px;bottom:10px;width:104px;height:104px;border-radius:50%;
      background:rgba(20,10,40,.55);border:2px solid rgba(255,217,90,.7);pointer-events:auto;touch-action:none;
      box-shadow:0 0 14px rgba(255,79,163,.35)}
    .walk-knob{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;
      background:radial-gradient(circle at 35% 30%,#fff3a1,#ff8c3b);box-shadow:0 2px 8px rgba(0,0,0,.5)}
    .walk-act{position:absolute;right:10px;bottom:16px;min-height:52px;max-width:60%;padding:8px 16px;border-radius:26px;
      border:2px solid #ffd95a;background:#2b0f45;color:#fff;font-weight:900;font-size:.9rem;pointer-events:auto;
      box-shadow:0 0 16px rgba(255,217,90,.55);animation:walkPulse 1s ease-in-out infinite}
    .walk-act[hidden]{display:none}
    .walk-hint{position:absolute;left:50%;top:8px;transform:translateX(-50%);padding:4px 10px;border-radius:12px;
      background:rgba(20,10,40,.8);color:#ffe9a8;font-size:.72rem;font-weight:800;white-space:nowrap;
      animation:walkHint 9s forwards}
    .room-hotspot.walk-near{filter:drop-shadow(0 0 5px #ffd95a) drop-shadow(0 0 12px #ff4fa3)}
    @media (pointer:fine){.walk-joy{display:none}}
    @media (min-width:900px){.walk-act{left:0;right:0;margin:0 auto;width:max-content}}
    @keyframes walkPulse{50%{box-shadow:0 0 26px rgba(255,217,90,.9)}}
    @keyframes walkHint{0%,80%{opacity:1}100%{opacity:0}}
    @media (prefers-reduced-motion:reduce){.walk-act{animation:none}}
  `;
  document.head.appendChild(st);
}

function buildAvatar(mood) {
  const skin = "#e3ab7e";
  const eyes = mood === "panicked"
    ? `<circle cx="2.5" cy="-21" r="3.2" fill="#fff"/><circle cx="3.3" cy="-21" r="1.5" fill="#111"/><circle cx="10" cy="-21" r="3.2" fill="#fff"/><circle cx="10.8" cy="-21" r="1.5" fill="#111"/>`
    : mood === "happy"
      ? `<circle cx="3" cy="-21" r="1.9" fill="#111"/><circle cx="10" cy="-21" r="1.9" fill="#111"/>`
      : `<path d="M0 -20.5 h6 M7 -20.5 h6" stroke="#111" stroke-width="2" stroke-linecap="round"/>`;
  const mouth = mood === "panicked"
    ? `<ellipse cx="7" cy="-11" rx="3.4" ry="3" fill="#3a0d1c"/>`
    : mood === "happy"
      ? `<path d="M2 -13 q5 6 10 0" stroke="#471d29" stroke-width="2" fill="none" stroke-linecap="round"/>`
      : `<ellipse cx="7" cy="-11" rx="2.6" ry="3" fill="#471d29"/>`;
  const extra = mood === "panicked"
    ? `<path d="M19 -30 q3 5 0 8 q-3 -3 0 -8" fill="#38bdf8"/>`
    : mood === "sleepy"
      ? `<text x="17" y="-33" fill="#ffd95a" font-size="9" font-weight="900">z</text>`
      : "";
  const leg = (x, cls, col) => `<g transform="translate(${x} 0)"><g class="${cls}"><rect x="-4.5" y="18" width="9" height="17" rx="4" fill="${col}"/><path d="M-6 34 h13 q3 0 3 4 v2 h-16z" fill="#f8fafc"/><rect x="-6" y="38" width="16" height="3" rx="1.5" fill="#ff4fa3"/></g></g>`;
  const arm = (x, cls, col) => `<g transform="translate(${x} -2)"><g class="${cls}"><rect x="-3" y="-2" width="6" height="18" rx="3" fill="${col}"/><circle cx="0" cy="17" r="3.4" fill="${skin}"/></g></g>`;
  return `
    <ellipse cx="0" cy="40" rx="19" ry="5.5" fill="#000" opacity="0.35"/>
    ${leg(-5, "wk-legB", "#1c274a")}
    ${arm(-9, "wk-armB", "#1f8fc4")}
    <rect x="-19" y="-5" width="12" height="24" rx="6" fill="#ff6b35" stroke="#ffe66d" stroke-width="1.5"/>
    ${leg(5, "wk-legF", "#27345f")}
    <rect x="-11" y="-7" width="23" height="27" rx="9" fill="#38bdf8"/>
    <rect x="-11" y="7" width="23" height="4" fill="#fff" opacity="0.3"/>
    <path d="M-5 -6 L-2 18" stroke="#9a3412" stroke-width="3" stroke-linecap="round"/>
    ${arm(9, "wk-armF", "#2aa6e0")}
    <rect x="1" y="-10" width="8" height="6" fill="${skin}"/>
    <circle cx="-6" cy="-19" r="3" fill="#cf935f"/>
    <circle cx="5" cy="-20" r="13.5" fill="${skin}"/>
    <path d="M-9 -22 Q-9 -37 5 -36 Q19 -36 18.5 -21 Q13 -29 5 -28 Q-3 -28 -9 -22Z" fill="#190d29"/>
    <path d="M-1 -35 q4 -8 11 -2 q-5 0 -7 3z" fill="#190d29"/>
    ${eyes}
    <path d="M8 -17 q3 1 1 3" stroke="#c68b5e" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    ${mouth}
    ${extra}`;
}

function animateParts(speedRatio) {
  const p = current.parts;
  const moving = speedRatio > 0.05;
  const t = performance.now() / 1000;
  const s = moving ? Math.sin(phase) : Math.sin(t * 2) * 0.06;
  const lg = 30 * Math.min(1.3, speedRatio);
  const ar = moving ? 26 * Math.min(1.3, speedRatio) : 8;
  p.legF.setAttribute("transform", `rotate(${(-s * lg).toFixed(1)} 0 18)`);
  p.legB.setAttribute("transform", `rotate(${(s * lg).toFixed(1)} 0 18)`);
  p.armF.setAttribute("transform", `rotate(${(s * ar).toFixed(1)} 0 -2)`);
  p.armB.setAttribute("transform", `rotate(${(-s * ar).toFixed(1)} 0 -2)`);
}

function nearestSpot() {
  let best = null;
  let bestD = NEAR;
  for (const [id, p] of Object.entries(SPOTS)) {
    const d = Math.hypot(p.x - pos.x, p.y - pos.y);
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}

function interact(id) {
  const now = performance.now();
  if (now - lastInteract < 450) return;
  const btn = document.querySelector(`[data-spot-btn="${id}"]`);
  if (!btn) return;
  lastInteract = now;
  btn.click();
}

function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const gp of pads || []) {
    if (!gp) continue;
    const ax = gp.axes?.[0] || 0, ay = gp.axes?.[1] || 0;
    return { x: Math.abs(ax) > 0.18 ? ax : 0, y: Math.abs(ay) > 0.18 ? ay : 0, action: Boolean(gp.buttons?.[0]?.pressed), run: Boolean(gp.buttons?.[1]?.pressed || gp.buttons?.[7]?.pressed) };
  }
  return { x: 0, y: 0, action: false, run: false };
}

function init(svg) {
  const stage = svg.closest(".room-stage");
  const avatar = svg.querySelector('g[transform="translate(182, 260)"]');
  if (!stage || !avatar) return;
  injectStyle();
  stage.querySelectorAll(".walk-ui").forEach((n) => n.remove());

  const old = avatar.innerHTML;
  const mood = old.includes('ry="3.5"') ? "panicked" : old.includes("q5 5 10 0") ? "happy" : "sleepy";
  avatar.innerHTML = buildAvatar(mood);
  const parts = {
    legF: avatar.querySelector(".wk-legF"),
    legB: avatar.querySelector(".wk-legB"),
    armF: avatar.querySelector(".wk-armF"),
    armB: avatar.querySelector(".wk-armB"),
  };

  const ui = document.createElement("div");
  ui.className = "walk-ui";
  const hint = finePointer ? "WASD / arrows to walk \u2022 Shift to run \u2022 E to use \u2022 click floor to go" : "Joystick to walk \u2022 tap floor to go";
  ui.innerHTML = `<div class="walk-hint">${hint}</div>
    <div class="walk-joy" aria-label="Movement joystick"><div class="walk-knob"></div></div>
    <button class="walk-act" type="button" hidden></button>`;
  stage.appendChild(ui);

  const joy = ui.querySelector(".walk-joy");
  const knob = ui.querySelector(".walk-knob");
  const act = ui.querySelector(".walk-act");
  const R = 38;
  let dragging = false;

  const setFromEvent = (e) => {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.hypot(dx, dy) / R;
    if (m < 0.15) { joyVec.x = 0; joyVec.y = 0; } else { joyVec.x = dx / R; joyVec.y = dy / R; }
    tapTarget = null; pendingSpot = null;
  };
  const endJoy = () => { dragging = false; joyVec.x = 0; joyVec.y = 0; knob.style.transform = ""; };
  joy.addEventListener("pointerdown", (e) => { e.preventDefault(); try { joy.setPointerCapture(e.pointerId); } catch (_) {} dragging = true; setFromEvent(e); });
  joy.addEventListener("pointermove", (e) => { if (dragging) setFromEvent(e); });
  joy.addEventListener("pointerup", endJoy);
  joy.addEventListener("pointercancel", endJoy);

  act.addEventListener("click", () => { if (current?.near) interact(current.near); });

  const toSvg = (e) => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  };

  svg.addEventListener("pointerdown", (e) => {
    if (e.target.closest?.(".room-hotspot")) return;
    const p = toSvg(e);
    tapTarget = { x: clamp(p.x, BOUNDS.minX, BOUNDS.maxX), y: clamp(p.y - 36, BOUNDS.minY, BOUNDS.maxY) };
    pendingSpot = null;
  });

  svg.addEventListener("click", (e) => {
    const hs = e.target.closest?.(".room-hotspot");
    const id = hs?.dataset?.spot;
    if (!id || !SPOTS[id]) return;
    if (Math.hypot(SPOTS[id].x - pos.x, SPOTS[id].y - pos.y) <= NEAR) return;
    e.stopPropagation();
    e.preventDefault();
    tapTarget = { ...SPOTS[id] };
    pendingSpot = id;
  }, true);

  current = { svg, avatar, act, parts, near: null };
}

function updateNear() {
  if (!current) return;
  const id = nearestSpot();
  if (id === current.near) return;
  current.svg.querySelectorAll(".room-hotspot.walk-near").forEach((n) => n.classList.remove("walk-near"));
  current.near = id;
  if (!id) { current.act.hidden = true; return; }
  current.svg.querySelector(`[data-spot="${id}"]`)?.classList.add("walk-near");
  const label = document.querySelector(`[data-spot-btn="${id}"]`)?.textContent?.trim() || id;
  current.act.textContent = `${label} \u2022 ${finePointer ? "E" : "TAP"}`;
  current.act.hidden = false;
}

function step(dt) {
  const blocked = Boolean(document.querySelector(".modal-backdrop"));
  const pad = readPad();
  let ix = 0, iy = 0, run = keys.has("sprint") || pad.run;
  if (!blocked) {
    const dir = keys.has("left") || keys.has("right") || keys.has("up") || keys.has("down");
    if (keys.has("left")) ix -= 1;
    if (keys.has("right")) ix += 1;
    if (keys.has("up")) iy -= 1;
    if (keys.has("down")) iy += 1;
    ix += joyVec.x + pad.x; iy += joyVec.y + pad.y;
    if (dir || pad.x || pad.y) { tapTarget = null; pendingSpot = null; }
    if (!ix && !iy && tapTarget) {
      const dx = tapTarget.x - pos.x, dy = tapTarget.y - pos.y, d = Math.hypot(dx, dy);
      if (d < 3) { tapTarget = null; } else { ix = dx / d; iy = dy / d; }
    }
    if (pad.action && !padPrevAction && current.near) interact(current.near);
  }
  padPrevAction = pad.action;

  const m = Math.min(1, Math.hypot(ix, iy));
  const len = Math.hypot(ix, iy) || 1;
  const top = SPEED * (run ? RUN : 1);
  const tvx = (ix / len) * m * top, tvy = (iy / len) * m * top;
  const k = Math.min(1, dt * (m > 0.05 ? 11 : 16));
  vel.x += (tvx - vel.x) * k;
  vel.y += (tvy - vel.y) * k;
  const sp = Math.hypot(vel.x, vel.y);
  const ratio = sp / SPEED;
  if (sp > 4) {
    pos.x = clamp(pos.x + vel.x * dt, BOUNDS.minX, BOUNDS.maxX);
    pos.y = clamp(pos.y + vel.y * dt, BOUNDS.minY, BOUNDS.maxY);
    if (Math.abs(vel.x) > 8) facing = vel.x < 0 ? -1 : 1;
    phase += dt * (8 + ratio * 6);
  }
  const bob = sp > 4 ? Math.abs(Math.sin(phase)) * -2.2 * Math.min(1.3, ratio) : 0;
  current.avatar.setAttribute("transform", `translate(${pos.x.toFixed(1)}, ${(pos.y + bob).toFixed(1)}) scale(${facing * SCALE}, ${SCALE})`);
  animateParts(sp > 4 ? ratio : 0);
  updateNear();

  if (pendingSpot && !tapTarget && !blocked) {
    if (current.near === pendingSpot) interact(pendingSpot);
    pendingSpot = null;
  }
}

function loop(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  if (current && !current.svg.isConnected) current = null;
  if (current) step(dt);
  requestAnimationFrame(loop);
}

const KEY = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", Shift: "sprint" };
window.addEventListener("keydown", (e) => {
  if (!current || /INPUT|TEXTAREA/.test(e.target?.tagName || "")) return;
  const k = KEY[e.key];
  if (k) { keys.add(k); if (e.key.startsWith("Arrow")) e.preventDefault(); return; }
  if ((e.key === "e" || e.key === "E" || e.key === "Enter" || (e.key === " " && e.target === document.body)) && current.near) {
    e.preventDefault();
    interact(current.near);
  }
});
window.addEventListener("keyup", (e) => { const k = KEY[e.key]; if (k) keys.delete(k); });
window.addEventListener("blur", () => keys.clear());

function check() {
  const svg = document.querySelector(".room-svg");
  if (!svg) { current = null; return; }
  if (!seen.has(svg)) { seen.add(svg); init(svg); }
}
new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
check();
requestAnimationFrame(loop);

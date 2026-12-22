// Walkable character for the room scene. Attaches to the rendered room SVG without touching game logic.
// Walk with joystick / WASD / arrows / tap the floor. Stand near an object, then press the action button (or E) to do the task.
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
const START = { x: 182, y: 260 };

const pos = { x: START.x, y: START.y };
const joyVec = { x: 0, y: 0 };
const keys = new Set();
const seen = new WeakSet();
let facing = 1;
let phase = 0;
let tapTarget = null;
let pendingSpot = null;
let current = null;
let lastInteract = 0;
let lastTs = performance.now();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function injectStyle() {
  if (document.getElementById("walker-style")) return;
  const st = document.createElement("style");
  st.id = "walker-style";
  st.textContent = `
    .room-stage{position:relative}
    .walk-ui{position:absolute;inset:0;pointer-events:none;z-index:5}
    .walk-joy{position:absolute;left:10px;bottom:10px;width:96px;height:96px;border-radius:50%;
      background:rgba(20,10,40,.55);border:2px solid rgba(255,217,90,.7);pointer-events:auto;touch-action:none;
      box-shadow:0 0 14px rgba(255,79,163,.35)}
    .walk-knob{position:absolute;left:50%;top:50%;width:42px;height:42px;margin:-21px 0 0 -21px;border-radius:50%;
      background:radial-gradient(circle at 35% 30%,#fff3a1,#ff8c3b);box-shadow:0 2px 8px rgba(0,0,0,.5)}
    .walk-act{position:absolute;right:10px;bottom:16px;min-height:52px;max-width:60%;padding:8px 16px;border-radius:26px;
      border:2px solid #ffd95a;background:#2b0f45;color:#fff;font-weight:900;font-size:.9rem;pointer-events:auto;
      box-shadow:0 0 16px rgba(255,217,90,.55);animation:walkPulse 1s ease-in-out infinite}
    .walk-act[hidden]{display:none}
    .walk-hint{position:absolute;left:50%;top:8px;transform:translateX(-50%);padding:4px 10px;border-radius:12px;
      background:rgba(20,10,40,.8);color:#ffe9a8;font-size:.7rem;font-weight:800;white-space:nowrap;
      animation:walkHint 7s forwards}
    .room-hotspot.walk-near{filter:drop-shadow(0 0 5px #ffd95a) drop-shadow(0 0 12px #ff4fa3)}
    @keyframes walkPulse{50%{transform:scale(1.05)}}
    @keyframes walkHint{0%,75%{opacity:1}100%{opacity:0}}
    @media (prefers-reduced-motion:reduce){.walk-act{animation:none}}
  `;
  document.head.appendChild(st);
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

function init(svg) {
  const stage = svg.closest(".room-stage");
  const avatar = svg.querySelector('g[transform="translate(182, 260)"]');
  if (!stage || !avatar) return;
  injectStyle();
  stage.querySelectorAll(".walk-ui").forEach((n) => n.remove());

  const ui = document.createElement("div");
  ui.className = "walk-ui";
  ui.innerHTML = `<div class="walk-hint">Walk: joystick / WASD / tap floor</div>
    <div class="walk-joy" aria-label="Movement joystick"><div class="walk-knob"></div></div>
    <button class="walk-act" type="button" hidden></button>`;
  stage.appendChild(ui);

  const joy = ui.querySelector(".walk-joy");
  const knob = ui.querySelector(".walk-knob");
  const act = ui.querySelector(".walk-act");
  const R = 34;
  let dragging = false;

  const setFromEvent = (e) => {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
    joyVec.x = dx / R; joyVec.y = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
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

  current = { svg, avatar, act, near: null, shownLabel: "" };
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
  current.act.textContent = `${label} • TAP / E`;
  current.act.hidden = false;
}

function step(dt) {
  const blocked = Boolean(document.querySelector(".modal-backdrop"));
  let vx = 0, vy = 0;
  if (!blocked) {
    if (keys.has("left")) vx -= 1;
    if (keys.has("right")) vx += 1;
    if (keys.has("up")) vy -= 1;
    if (keys.has("down")) vy += 1;
    vx += joyVec.x; vy += joyVec.y;
    if (keys.size) { tapTarget = null; pendingSpot = null; }
    if (!vx && !vy && tapTarget) {
      const dx = tapTarget.x - pos.x, dy = tapTarget.y - pos.y, d = Math.hypot(dx, dy);
      if (d < 3) { tapTarget = null; } else { vx = dx / d; vy = dy / d; }
    }
  }
  const m = Math.min(1, Math.hypot(vx, vy));
  if (m > 0.05) {
    const len = Math.hypot(vx, vy);
    pos.x = clamp(pos.x + (vx / len) * m * SPEED * dt, BOUNDS.minX, BOUNDS.maxX);
    pos.y = clamp(pos.y + (vy / len) * m * SPEED * dt, BOUNDS.minY, BOUNDS.maxY);
    if (Math.abs(vx) > 0.1) facing = vx < 0 ? -1 : 1;
    phase += dt * 12;
  }
  const bob = m > 0.05 ? Math.sin(phase) * 1.8 : 0;
  current.avatar.setAttribute("transform", `translate(${pos.x.toFixed(1)}, ${(pos.y + bob).toFixed(1)}) scale(${facing}, 1)`);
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

const KEY = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down" };
window.addEventListener("keydown", (e) => {
  if (!current || /INPUT|TEXTAREA/.test(e.target?.tagName || "")) return;
  const k = KEY[e.key];
  if (k) { keys.add(k); if (e.key.startsWith("Arrow")) e.preventDefault(); return; }
  if ((e.key === "e" || e.key === "E" || (e.key === " " && e.target === document.body)) && current.near) {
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

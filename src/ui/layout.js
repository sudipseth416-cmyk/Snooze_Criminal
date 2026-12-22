// Fullscreen toggle for desktop (button + F key). Browsers need a user gesture to enter fullscreen.
const wide = window.matchMedia("(min-width: 900px)");

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

const btn = document.createElement("button");
btn.className = "fs-btn";
btn.type = "button";
btn.textContent = "\u26F6";
btn.title = "Fullscreen (F)";
btn.setAttribute("aria-label", "Toggle fullscreen");
btn.addEventListener("click", toggleFullscreen);
document.body.appendChild(btn);

window.addEventListener("keydown", (e) => {
  if (!wide.matches || /INPUT|TEXTAREA/.test(e.target?.tagName || "")) return;
  if (e.key === "f" || e.key === "F") toggleFullscreen();
});

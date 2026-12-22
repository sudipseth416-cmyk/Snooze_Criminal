// Entry point bootstrap (Section 1: project setup only).
// Engine, data, and UI screens are intentionally added in later sections.

export function getBootMessage() {
  return "Project setup complete. Ready for the game engine.";
}

if (typeof document !== "undefined") {
  const statusEl = document.getElementById("boot-status");
  if (statusEl) {
    statusEl.textContent = getBootMessage();
    statusEl.dataset.ready = "true";
  }
}

import { mountApp } from "./ui/app.js";

export function getBootMessage() {
  return "Snooze Criminal loaded.";
}

if (typeof document !== "undefined") {
  const root = document.getElementById("app");
  if (root) {
    mountApp(root);
  }
}

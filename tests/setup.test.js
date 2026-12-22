import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getBootMessage } from "../src/main.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("project layout has all required files and directories", () => {
  const required = [
    "index.html",
    "package.json",
    "README.md",
    "BUILD_LOG.md",
    "src/main.js",
    "src/engine",
    "src/ui",
    "src/data",
    "tests",
  ];

  for (const relPath of required) {
    assert.ok(
      fs.existsSync(path.join(rootDir, relPath)),
      `Missing required path: ${relPath}`
    );
  }
});

test("package.json uses ES modules and Node built-in test runner", () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
  );
  assert.equal(pkg.type, "module");
  assert.equal(pkg.scripts?.test, "node --test");
});

test("index.html is mobile-first, loads ES module with relative path, and uses no external CDN", () => {
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  assert.match(html, /name="viewport"/);
  assert.match(html, /<script type="module" src="\.\/src\/main\.js"><\/script>/);
  assert.doesNotMatch(html, /(?:src|href)=["'](?:https?:)?\/\//i);
});

test("src/main.js exports boot message cleanly without DOM", () => {
  assert.equal(typeof getBootMessage(), "string");
  assert.ok(getBootMessage().length > 0);
});

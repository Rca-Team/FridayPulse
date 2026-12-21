const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getAppHint, LAPTOP_APPS_SUMMARY } = require("../app/app-knowledge");
const { shortcut } = require("../app/shortcuts");
const { validate } = require("../app/commands");
const { Personalization } = require("../app/personalization");
const { formatContextPack } = require("../app/context-pack");

test("getAppHint returns tailored execution playbooks for active apps and requests", () => {
  assert.match(getAppHint("Google Chrome - YouTube", ""), /primary\+l/);
  assert.match(getAppHint("Google Chrome", "open chrome flags"), /chrome:\/\/settings/);
  assert.match(getAppHint("Google Chrome", "search open tabs"), /primary\+shift\+a/);
  assert.match(getAppHint("Antigravity IDE", "open command palette"), /primary\+shift\+p/);
  assert.match(getAppHint("Settings", "open bluetooth settings"), /ms-settings:/);
  assert.match(getAppHint("Settings", "open windows settings"), /meta\+i/);
  assert.match(getAppHint("Visual Studio Code", "find file"), /primary\+p/);
  assert.match(getAppHint("", "WhatsApp pe message search karo"), /primary\+f/);
  assert.equal(getAppHint("", ""), "");
  assert.match(LAPTOP_APPS_SUMMARY, /Antigravity IDE/);
});

test("shortcut resolves Chrome, Antigravity, and Windows Settings chords", () => {
  assert.deepEqual(shortcut("incognito", "win32"), { action: "press", text: "primary+shift+n" });
  assert.deepEqual(shortcut("command palette", "win32"), { action: "press", text: "primary+shift+p" });
  assert.deepEqual(shortcut("open settings", "win32"), { action: "press", text: "meta+i" });
  assert.deepEqual(shortcut("clipboard history", "win32"), { action: "press", text: "meta+v" });
});

test("validate accepts drag with start and destination coordinates", () => {
  const steps = validate([
    { action: "drag", x: 150, y: 300, toX: 800, toY: 500, effect: "none" },
  ]);
  assert.equal(steps[0].action, "drag");
  assert.equal(steps[0].toX, 800);
  assert.equal(steps[0].toY, 500);
  assert.throws(
    () => validate([{ action: "drag", x: 150, y: 300, effect: "none" }]),
    /Invalid position/,
  );
});

test("Personalization learns feedback, habits, and injects summary into context pack", () => {
  const p = new Personalization();
  p.learnInteraction("My name is Gaurav", "Done", "done", "Antigravity IDE");
  p.learnInteraction("Always use Pukhraj Chrome profile", "Done", "done", "Google Chrome");
  p.learnInteraction("Open Antigravity IDE", "Done", "done", "Antigravity IDE");
  p.learnInteraction("Open Antigravity IDE", "Done", "done", "Antigravity IDE");
  const summary = p.summarize();
  assert.match(summary, /User: Gaurav/);
  assert.match(summary, /Antigravity IDE/);
  assert.match(summary, /Always use Pukhraj Chrome profile/);
  assert.match(summary, /Common tasks: Open Antigravity IDE/);
  const pack = formatContextPack({
    platform: "win32",
    personalization: summary,
    activeWindow: "Antigravity IDE",
  });
  assert.match(pack, /Personalization: User: Gaurav/);
});

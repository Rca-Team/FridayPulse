const test = require("node:test"),
  assert = require("node:assert/strict");
const { Listener } = require("../app/wake");
const { local } = require("../app/commands");
test("live wake accepts a named shortcut but never arms unprefixed follow-ups", () => {
  const s = new Listener();
  assert.equal(s.hear("Hey Friday, open Chrome", 1, true), "open chrome");
  assert.equal(s.hear("open calculator", 2, true), undefined);
  assert.equal(s.hear("Hey Friday", 3, true), "wake");
  assert.equal(s.hear("Friday", 4, true), "wake");
  assert.equal(s.hear("stop", 5, true), "stop");
});
test("standby ignores incidental commands", () => {
  const s = new Listener();
  assert.equal(s.hear("open chrome"), undefined);
  assert.equal(s.hear("hey friday don't open chrome"), undefined);
});
test("wake and follow-ups expire after silence", () => {
  const s = new Listener();
  assert.equal(s.hear("Hey Friday", 0), "wake");
  assert.equal(s.hear("open calculator", 29000), "open calculator");
  assert.equal(s.hear("scroll down", 46000), "scroll down");
  assert.equal(s.hear("open chrome", 76001), undefined);
});
test("combined, capability question, sleep and stop", () => {
  const s = new Listener();
  assert.equal(s.hear("Hey Friday, notepad kholo"), "open notepad");
  assert.equal(s.hear("what can you do"), "help");
  assert.equal(s.hear("go to sleep"), "sleep");
  assert.equal(s.hear("open notepad"), undefined);
  assert.equal(s.hear("stop"), "stop");
});
test("only known non-destructive shortcuts accepted", () => {
  const s = new Listener();
  s.hear("hey friday");
  for (const x of [
    "open notepad",
    "open calculator",
    "open chrome",
    "scroll down",
    "scroll up",
  ])
    assert.ok(local(s.hear(x)));
  for (const x of ["click", "type yes", "press enter", "delete", "send"])
    assert.equal(s.hear(x), undefined);
});

test("Hi Friday, Hello Friday and Friday alone wake Friday too", () => {
  const { Listener } = require("../app/wake");
  const listener = new Listener();
  assert.equal(listener.hear("Hi Friday", 0), "wake");
  assert.equal(listener.hear("Friday", 0), "wake");
  assert.equal(listener.hear("hello friday open notepad", 1), "open notepad");
});

test("Friday followed by any free-form command executes in one breath like Hey Google", () => {
  const s = new Listener();
  assert.equal(
    s.hear("Friday open Chrome and search weather", 10, true),
    "open chrome and search weather",
  );
  assert.equal(
    s.hear("Hey Friday WhatsApp pe Gaurav ko message bhejo", 20),
    "whatsapp pe gaurav ko message bhejo",
  );
});

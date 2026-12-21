const { test } = require("node:test");
const assert = require("node:assert/strict");
const { formatContextPack } = require("../app/context-pack");

test("formatContextPack includes system, active file, wireless printers and preferences", () => {
  const out = formatContextPack({
    now: new Date("2026-12-20T12:00:00"),
    platform: "win32",
    printers: [
      { Name: "EPSON L5190 Series", PortName: "WSD-00c9c3ac" },
      { Name: "Microsoft Print to PDF", PortName: "PORTPROMPT:" },
    ],
    activeFile: "C:\\Users\\Gaurav\\Pictures\\Friday\\shot.png",
    preferences: "Preferred browser: Chrome",
    routines: ["Work mode"],
  });
  assert.match(out, /System: Windows/);
  assert.match(out, /Active file: shot\.png/);
  assert.match(out, /Printers: EPSON L5190 Series \(wireless\), Microsoft Print to PDF/);
  assert.match(out, /Preferences: Preferred browser: Chrome/);
  assert.match(out, /Saved routines: Work mode/);
});

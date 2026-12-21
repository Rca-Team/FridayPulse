const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parsePrintIntent, pickWirelessPrinter, executePrint } = require("../app/print");

test("parsePrintIntent recognizes English, Hindi and Hinglish print commands", () => {
  assert.deepEqual(parsePrintIntent("Friday, wireless print karo"), { printerHint: "" });
  assert.deepEqual(parsePrintIntent("Hey Friday print this"), { printerHint: "" });
  assert.deepEqual(parsePrintIntent("print on Epson"), { printerHint: "epson" });
  assert.deepEqual(parsePrintIntent("वायरलेस प्रिंट करो"), { printerHint: "" });
  assert.equal(parsePrintIntent("open chrome"), null);
});

test("pickWirelessPrinter prioritizes WSD/network printers over virtual PDF/Fax", () => {
  const printers = [
    { Name: "Microsoft Print to PDF", PortName: "PORTPROMPT:", Default: true, PrinterStatus: 0 },
    { Name: "Fax", PortName: "SHRFAX:", Default: false, PrinterStatus: 0 },
    { Name: "EPSON L5190 Series", PortName: "WSD-00c9c3ac-7c0b-4cf1-b9e5-4aaa00c89613", Default: false, PrinterStatus: 0 },
  ];
  assert.equal(pickWirelessPrinter(printers)?.Name, "EPSON L5190 Series");
  assert.equal(pickWirelessPrinter(printers, "pdf")?.Name, "Microsoft Print to PDF");
});

test("executePrint opens print dialog with ctrl+p when no file is selected", async () => {
  const pressed = [];
  const result = await executePrint({
    filePath: "",
    pressShortcut: (k) => pressed.push(k),
    platform: "linux",
  });
  assert.equal(result.ok, true);
  assert.equal(result.mode, "dialog");
  assert.deepEqual(pressed, ["ctrl+p"]);
});

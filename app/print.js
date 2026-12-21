const { execFile } = require("node:child_process");
const { existsSync } = require("node:fs");
const { win32: path } = require("node:path");

const virtualPrinter =
  /^(?:microsoft print to pdf|microsoft xps document writer|onenote|fax)$/i;
const wirelessPort = /^(?:wsd-|ip_|tcp|http|\\\\)/i;

/**
 * Parse natural English, Hindi, or Hinglish print requests.
 * Returns { printerHint } when the utterance is a print request, or null.
 */
function parsePrintIntent(input) {
  if (typeof input !== "string") return null;
  const clean = input
    .trim()
    .toLowerCase()
    .replace(/^(?:hey\s+|hi\s+|hello\s+|ok(?:ay)?\s+)?friday[, ]+/i, "")
    .replace(/[.!?।]+$/u, "")
    .trim();
  if (!clean) return null;

  const isPrint =
    /^(?:(?:wireless|wifi|wi-fi|network)\s+)?print(?:\s+(?:this|it|page|document|file|screen|karo|kar do|kar de|on\s+.+))?$/i.test(
      clean,
    ) ||
    /^(?:(?:wireless|wifi|wi-fi|network)\s+)?(?:this|it|page|document|file|isko|is page ko|is file ko)\s+(?:wireless\s+)?print\s*(?:karo|kar do|kar de)?$/i.test(
      clean,
    ) ||
    /^(?:प्रिंट|वायरलेस प्रिंट)\s*(?:करो|कर दो|कर दे)?$/u.test(clean);

  if (!isPrint) return null;
  const onMatch = /\bon\s+([a-z0-9 ._-]{2,48})$/i.exec(clean);
  return { printerHint: onMatch ? onMatch[1].trim() : "" };
}

/**
 * Pick the best wireless/network printer from Get-Printer rows.
 */
function pickWirelessPrinter(printers, hint = "") {
  if (!Array.isArray(printers) || !printers.length) return null;
  const valid = printers.filter(
    (p) => p && typeof p.Name === "string" && p.Name.trim(),
  );
  if (!valid.length) return null;

  const query = String(hint || "").trim().toLowerCase();
  if (query) {
    const exact = valid.find((p) => p.Name.toLowerCase().includes(query));
    if (exact) return exact;
  }

  const score = (p) => {
    let s = 0;
    const port = String(p.PortName || "");
    const name = p.Name.trim();
    if (!virtualPrinter.test(name)) s += 100;
    if (wirelessPort.test(port)) s += 50;
    if (p.Default === true) s += 10;
    if (p.PrinterStatus === 0 || p.PrinterStatus === "Normal") s += 5;
    return s;
  };

  return [...valid].sort((a, b) => score(b) - score(a))[0];
}

function listPrinters(platform = process.platform) {
  if (platform !== "win32") return Promise.resolve([]);
  const bin = path.join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  return new Promise((resolve) => {
    execFile(
      bin,
      [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); Get-Printer | Select-Object Name, PortName, PrinterStatus, Default | ConvertTo-Json -Compress",
      ],
      { windowsHide: true, timeout: 5000 },
      (err, stdout) => {
        if (err || !stdout) return resolve([]);
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(Array.isArray(parsed) ? parsed : parsed ? [parsed] : []);
        } catch {
          resolve([]);
        }
      },
    );
  });
}

function sendFileToPrinter(filePath, printerName) {
  const bin = path.join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  return new Promise((resolve, reject) => {
    const args = printerName
      ? "Start-Process -FilePath $env:FRIDAY_PRINT_FILE -Verb PrintTo -ArgumentList $env:FRIDAY_PRINTER -WindowStyle Hidden"
      : "Start-Process -FilePath $env:FRIDAY_PRINT_FILE -Verb Print -WindowStyle Hidden";
    execFile(
      bin,
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", args],
      {
        windowsHide: true,
        timeout: 10000,
        env: {
          ...process.env,
          FRIDAY_PRINT_FILE: filePath,
          FRIDAY_PRINTER: printerName || "",
        },
      },
      (err) => {
        if (err) reject(err);
        else resolve();
      },
    );
  });
}

/**
 * Execute wireless printing: direct file print when a file is active,
 * or Ctrl+P in the active window with wireless printer discovery.
 */
async function executePrint({
  hint = "",
  filePath = "",
  pressShortcut,
  platform = process.platform,
}) {
  const printers = await listPrinters(platform);
  const chosen = pickWirelessPrinter(printers, hint);
  const printerName = chosen?.Name || "";

  if (filePath && existsSync(filePath) && platform === "win32") {
    try {
      await sendFileToPrinter(filePath, printerName);
      return {
        ok: true,
        mode: "file",
        printer: printerName || "default printer",
        message: printerName
          ? `Sent ${path.basename(filePath)} to ${printerName}.`
          : `Sent ${path.basename(filePath)} to the default printer.`,
      };
    } catch {
      // Fall through to in-app Ctrl+P if PrintTo verb is unsupported for this extension.
    }
  }

  if (typeof pressShortcut === "function") {
    pressShortcut(platform === "darwin" ? "meta+p" : "ctrl+p");
  }
  return {
    ok: true,
    mode: "dialog",
    printer: printerName || "default printer",
    message: printerName
      ? `Opened print dialog (wireless printer ready: ${printerName}).`
      : "Opened print dialog.",
  };
}

module.exports = {
  parsePrintIntent,
  pickWirelessPrinter,
  listPrinters,
  executePrint,
};

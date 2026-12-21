const path = require("node:path");
const { listPrinters } = require("./print");
const { getAppHint, LAPTOP_APPS_SUMMARY } = require("./app-knowledge");

let cachedPrinters = [];
let printersFetchedAt = 0;

async function getPrintersCached(platform = process.platform) {
  if (platform !== "win32") return [];
  if (Date.now() - printersFetchedAt < 60000) return cachedPrinters;
  printersFetchedAt = Date.now();
  try {
    cachedPrinters = await listPrinters(platform);
  } catch {
    cachedPrinters = [];
  }
  return cachedPrinters;
}

/**
 * Build a compact situational context block for Friday's AI decision engine.
 */
function formatContextPack({
  now = new Date(),
  platform = process.platform,
  printers = [],
  activeFile = "",
  preferences = "",
  personalization = "",
  routines = [],
  activeWindow = "",
  requestText = "",
}) {
  const lines = [];
  const osName =
    platform === "win32" ? "Windows" : platform === "darwin" ? "macOS" : "Linux";
  const timeStr = now.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  lines.push(`System: ${osName} · ${timeStr}`);

  if (activeFile) {
    lines.push(`Active file: ${path.basename(activeFile)}`);
  }

  if (Array.isArray(printers) && printers.length) {
    const names = printers
      .filter((p) => p && typeof p.Name === "string")
      .slice(0, 4)
      .map((p) => {
        const wsd = /^(?:wsd-|ip_|tcp|http|\\\\)/i.test(String(p.PortName || ""));
        return wsd ? `${p.Name} (wireless)` : p.Name;
      });
    if (names.length) lines.push(`Printers: ${names.join(", ")}`);
  }

  if (typeof preferences === "string" && preferences.trim()) {
    lines.push(`Preferences: ${preferences.trim().slice(0, 240)}`);
  }

  if (typeof personalization === "string" && personalization.trim()) {
    lines.push(`Personalization: ${personalization.trim().slice(0, 480)}`);
  }

  if (Array.isArray(routines) && routines.length) {
    lines.push(`Saved routines: ${routines.slice(0, 6).join(", ")}`);
  }

  const appHint = getAppHint(activeWindow, requestText);
  if (appHint) lines.push(appHint);
  else if (activeWindow || requestText) lines.push(LAPTOP_APPS_SUMMARY);

  return lines.join("\n");
}

module.exports = {
  getPrintersCached,
  formatContextPack,
};

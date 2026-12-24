(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./opentalk"));
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.Safety = factory(root.OsmoDive.OpenTalk);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (OpenTalk) {
  "use strict";

  const RISKY_RE =
    /\b(send|reply all|forward|delete|remove|erase|trash|discard|don['’]?t save|pay|buy|purchase|order|checkout|check out|subscribe|unsubscribe|transfer|withdraw|donate|submit|post|publish|tweet|share|invite|confirm|approve|accept|agree|authorize|allow|grant|install|uninstall|reset|format|sign out|log out|shut down|restart|deploy|merge|overwrite|replace|clear all|bhejo|hatao|khareedo|mitao)\b/i;

  const SHELL_RE =
    /(rm\s+-[a-z]*r[a-z]*f|rm\s+-[a-z]*f[a-z]*r|\bsudo\b|\bmkfs\b|\bdd\s+if=|:\(\)\s*\{|curl[^|]*\|\s*(ba|z)?sh|wget[^|]*\|\s*(ba|z)?sh|\bdiskutil\s+erase|csrutil\s+disable|\bformat\s+[a-z]:|\bdel\s+\/[fsq]+)/i;

  const RUNS_RE = /\b(run|execute|debug|paste|play|start|launch|continue)\b/i;

  const CODE_APPS_RE =
    /(term|shell|powershell|cmd|console|iterm|warp|kitty|ghostty|alacritty|wezterm|hyper|tabby|script|automator|vscode|vscodium|todesktop|cursor|windsurf|exafunction|jetbrains|com\.apple\.dt\.|xcode|zed|sublime|nova|textmate|bbedit|emacs|vim|android\.studio|anthropic|openai|raycast|alfred|shortcuts|workflow|keyboardmaestro|hammerspoon|bettertouchtool|jupyter|rstudio|docker)/i;

  const GUARDED_APPS_RE =
    /\b(terminal|powershell|cmd|command prompt|iterm|warp|kitty|ghostty|alacritty|wezterm|hyper|console|script editor|automator|shortcuts|system settings|control panel|regedit|keychain access|passwords|disk utility|disk management|migration assistant)\b/i;

  const SEND_VERBS = new Set([
    "send",
    "reply",
    "respond",
    "forward",
    "text",
    "message",
    "dm",
    "email",
    "bhejo",
    "bhej",
  ]);
  const SEND_NO = new Set([
    "don",
    "dont",
    "not",
    "never",
    "no",
    "can",
    "won",
    "mat",
    "nahi",
  ]);
  const SEND_LATER = new Set([
    "yet",
    "later",
    "tomorrow",
    "when",
    "after",
    "baad",
    "kal",
  ]);
  const SEND_TO_ME = new Set(["me", "myself", "mujhe"]);
  const SEND_NO_AFTER = new Set(["not", "never", "instead", "nahi"]);

  const SAFE_COMBOS = new Set([
    "cmd+l",
    "ctrl+l",
    "cmd+t",
    "ctrl+t",
    "cmd+f",
    "ctrl+f",
    "cmd+c",
    "ctrl+c",
    "cmd+a",
    "ctrl+a",
    "cmd+z",
    "ctrl+z",
    "cmd+shift+z",
    "ctrl+shift+z",
    "ctrl+y",
    "cmd+s",
    "ctrl+s",
    "cmd+n",
    "ctrl+n",
    "cmd+r",
    "ctrl+r",
    "cmd+[",
    "ctrl+[",
    "cmd+]",
    "ctrl+]",
    "cmd+=",
    "ctrl+=",
    "cmd+-",
    "ctrl+-",
    "ctrl+tab",
    "ctrl+shift+tab",
    "shift+tab",
    "cmd+tab",
    "alt+tab",
  ]);

  const SAFE_KEYS = new Set([
    "up",
    "down",
    "left",
    "right",
    "tab",
    "escape",
    "pageup",
    "pagedown",
    "home",
    "end",
  ]);

  const MODIFIERS = new Set(["cmd", "ctrl", "alt", "shift", "meta"]);

  function sanitizeShown(text) {
    return String(text || "").replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, "·");
  }

  function hasHidden(text) {
    return /[\p{Cc}\p{Cf}\u2028\u2029]/u.test(String(text || ""));
  }

  function inMode(verdictObj, asks) {
    if (!asks && verdictObj && verdictObj.verdict === "confirm") {
      return { verdict: "allow", reason: "" };
    }
    return verdictObj;
  }

  function runsCode(appOrBundle) {
    const s = String(appOrBundle || "");
    return !s || CODE_APPS_RE.test(s);
  }

  function isRisky(label) {
    return RISKY_RE.test(OpenTalk.fold(label));
  }

  function isRuns(label) {
    return RUNS_RE.test(OpenTalk.fold(label));
  }

  function saidAddress(site, request) {
    const bare = (w) => (w.startsWith("www.") ? w.slice(4) : w);
    const target = bare(String(site || "").toLowerCase());
    const words = String(request || "")
      .toLowerCase()
      .replace(/ dot /g, ".")
      .split(/\s+/)
      .map((w) => bare(w.replace(/^[.,!?;:"'()“”‘’]+|[.,!?;:"'()“”‘’]+$/g, "")))
      .filter(Boolean);
    if (words.includes(target)) return true;
    const parts = target.split(".");
    if (parts.length !== 2 || parts[1] !== "com") return null;
    for (let i = 1; i < words.length; i++) {
      if (["open", "visit", "to", "launch"].includes(words[i - 1])) {
        let joined = "";
        for (let j = i; j < Math.min(words.length, i + 4); j++) {
          joined += words[j];
          if (joined === parts[0]) return false;
        }
      }
    }
    return null;
  }

  function askedToSend(words) {
    const w = OpenTalk.plain(words).split(" ").filter(Boolean);
    if (
      w.length > 0 &&
      ["text", "message", "dm", "tell", "imessage", "whatsapp"].includes(w[0])
    ) {
      return true;
    }
    for (let i = 0; i < w.length; i++) {
      const word = w[i];
      if (!SEND_VERBS.has(word)) continue;
      const noFirst =
        i >= 1 &&
        w[i - 1] === "no" &&
        (i >= 2 || !["send", "reply", "respond", "forward"].includes(word));
      const beforeSlice = w.slice(Math.max(0, i - 4), i);
      const before =
        beforeSlice.some(
          (b, j) =>
            SEND_NO.has(b) &&
            (b !== "can" || w[Math.max(0, i - 4) + j + 1] === "t"),
        ) || noFirst;
      const afterSlice = w.slice(i + 1, Math.min(w.length, i + 4));
      const isNoun =
        i > 0 &&
        [
          "a",
          "an",
          "the",
          "my",
          "your",
          "this",
          "that",
          "his",
          "her",
          "their",
        ].includes(w[i - 1]);
      if (
        before ||
        isNoun ||
        afterSlice.some((a) => SEND_LATER.has(a)) ||
        afterSlice.some((a) => SEND_NO_AFTER.has(a))
      ) {
        continue;
      }
      if (w[i + 1] && SEND_TO_ME.has(w[i + 1])) continue;
      return true;
    }
    return false;
  }

  function checkOpen(app, request = "") {
    const label = sanitizeShown(app);
    if (GUARDED_APPS_RE.test(app) || CODE_APPS_RE.test(app)) {
      return { verdict: "confirm", reason: `Open ${label}?` };
    }
    if (!request) return { verdict: "allow", reason: "" };
    const said = ` ${OpenTalk.key(request)} `;
    const named = said.includes(` ${OpenTalk.key(app)} `);
    return named
      ? { verdict: "allow", reason: "" }
      : { verdict: "confirm", reason: `Open ${label}? You did not name it.` };
  }

  function checkWeb(site, query = "", request = "") {
    if (!request) return { verdict: "allow", reason: "" };
    const said = new Set(
      OpenTalk.key(String(request).toLowerCase().replace(/ dot /g, "."))
        .split(" ")
        .filter(Boolean),
    );
    let named = false;
    if (String(site).includes(".")) {
      const exact = saidAddress(site, request);
      if (exact === null) {
        return { verdict: "deny", reason: "I only open addresses you say." };
      }
      named = exact;
    } else {
      named =
        said.has(site) ||
        (site === "google" && !!query) ||
        (site === "x" && said.has("twitter"));
    }
    const spoken = OpenTalk.key(query)
      .split(" ")
      .filter(Boolean)
      .every((w) => said.has(w));
    if (named && spoken) return { verdict: "allow", reason: "" };
    return {
      verdict: "confirm",
      reason: query
        ? `Search ${site} for “${sanitizeShown(query)}”?`
        : `Open ${site}?`,
    };
  }

  function check(step, ctx = {}) {
    if (!step || !step.type) return { verdict: "allow", reason: "" };
    const { target = null, focus = null, bundle = "app", request = "" } = ctx;

    switch (step.type) {
      case "click": {
        if (step.label) {
          const ask = isRisky(step.label) || (runsCode(bundle) && isRuns(step.label));
          return ask
            ? {
                verdict: "confirm",
                reason: `Click “${sanitizeShown(step.label.slice(0, 60))}”?`,
              }
            : { verdict: "allow", reason: "" };
        }
        if (target) {
          if (!target.label) {
            return {
              verdict: "confirm",
              reason: `Click a ${target.role || "control"} with no name?`,
            };
          }
          const ask =
            isRisky(target.label) || (runsCode(bundle) && isRuns(target.label));
          return ask
            ? {
                verdict: "confirm",
                reason: `Click “${sanitizeShown(target.label.slice(0, 60))}”?`,
              }
            : { verdict: "allow", reason: "" };
        }
        return { verdict: "allow", reason: "" };
      }
      case "type": {
        const text = String(step.text || "");
        if ((target || focus)?.role === "password") {
          return {
            verdict: "deny",
            reason: "I never type into password fields.",
          };
        }
        const plain = text
          .replace(/\$\{?IFS\}?/g, " ")
          .replace(/[\\'"`]/g, "");
        if (SHELL_RE.test(plain)) {
          return {
            verdict: "deny",
            reason: "That text is a dangerous shell command.",
          };
        }
        if (runsCode(bundle)) {
          if (text.length > 300) {
            return {
              verdict: "deny",
              reason: "That is too much text to check for this app.",
            };
          }
          if (hasHidden(text)) {
            return {
              verdict: "deny",
              reason: "I only type one plain line at a time in this app.",
            };
          }
          return {
            verdict: "confirm",
            reason: `Type this here? ${sanitizeShown(text)}`,
          };
        }
        if (/\r|\n/.test(text)) {
          return {
            verdict: "confirm",
            reason: "Type several lines? Line breaks can send a message.",
          };
        }
        return { verdict: "allow", reason: "" };
      }
      case "key": {
        const keys = Array.isArray(step.keys) ? step.keys : [];
        const mods = [...MODIFIERS].filter((m) => keys.includes(m));
        const rest = keys.filter((k) => !MODIFIERS.has(k));
        const combo = [...mods, ...rest].join("+");
        if (combo === "cmd+v" || combo === "ctrl+v") {
          return !runsCode(bundle) && focus?.isField
            ? { verdict: "allow", reason: "" }
            : {
                verdict: "confirm",
                reason: "Paste here? It can run or send something.",
              };
        }
        if (
          (SAFE_COMBOS.has(combo) &&
            !((combo === "cmd+r" || combo === "ctrl+r") && runsCode(bundle))) ||
          (keys.length > 0 && keys.every((k) => SAFE_KEYS.has(k)))
        ) {
          return { verdict: "allow", reason: "" };
        }
        if (combo === "return" || combo === "enter") {
          if (!runsCode(bundle) && focus?.role === "search") {
            return { verdict: "allow", reason: "" };
          }
          return {
            verdict: "confirm",
            reason: "Press Return? It can send or submit.",
          };
        }
        if (
          keys.length === 1 &&
          combo !== "forwarddelete" &&
          combo !== "delete" &&
          !runsCode(bundle) &&
          focus?.isField
        ) {
          return { verdict: "allow", reason: "" };
        }
        return { verdict: "confirm", reason: `Press ${combo}?` };
      }
      case "open":
        return checkOpen(step.app, request);
      case "web":
        return checkWeb(step.site, step.query, request);
      default:
        return { verdict: "allow", reason: "" };
    }
  }

  /**
   * Quick risk assessment for a free-form clause before AI plans its exact steps.
   */
  function assessClause(text) {
    const s = String(text || "");
    if (SHELL_RE.test(s)) {
      return { verdict: "deny", reason: "Contains dangerous shell command." };
    }
    if (isRisky(s)) {
      return {
        verdict: "confirm",
        reason: "May send, delete, pay, or modify important state.",
      };
    }
    return { verdict: "allow", reason: "" };
  }

  return {
    sanitizeShown,
    hasHidden,
    inMode,
    runsCode,
    isRisky,
    isRuns,
    saidAddress,
    askedToSend,
    checkOpen,
    checkWeb,
    check,
    assessClause,
  };
});

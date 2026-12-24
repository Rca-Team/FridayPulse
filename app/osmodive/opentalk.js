(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.OpenTalk = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FILLERS = new Set([
    "um",
    "uh",
    "er",
    "ah",
    "hmm",
    "hm",
    "oh",
    "well",
    "like",
    "you know",
    "hey",
    "hi",
    "hello",
    "ok",
    "okay",
    "alright",
  ]);

  const STOPS = new Set([
    "stop",
    "stop it",
    "cancel",
    "never mind",
    "nevermind",
    "abort",
    "halt",
    "freeze",
    "ruko",
    "ruk jao",
    "band karo",
  ]);

  const OFFS = new Set([
    "stop listening",
    "go to sleep",
    "sleep now",
    "turn off listening",
    "disable hands free",
    "sunna band karo",
  ]);

  const UNFINISHED = new Set([
    "and",
    "or",
    "but",
    "then",
    "with",
    "for",
    "to",
    "in",
    "on",
    "at",
    "from",
    "about",
    "into",
    "onto",
    "of",
    "that",
    "which",
    "if",
    "because",
    "while",
    "before",
    "after",
    "until",
    "the",
    "a",
    "an",
    "my",
    "your",
    "our",
    "their",
    "this",
    "these",
    "those",
    "aur",
    "phir",
    "fir",
    "ke",
    "ki",
    "ka",
    "ko",
    "mein",
    "par",
    "pe",
    "se",
  ]);

  const NEEDS_OBJECT = new Set([
    "open",
    "close",
    "search",
    "play",
    "type",
    "write",
    "click",
    "send",
    "find",
    "show",
    "make",
    "create",
    "set",
    "go",
    "switch",
    "scroll",
    "select",
    "launch",
    "start",
    "quit",
    "delete",
    "add",
    "put",
    "take",
    "copy",
    "paste",
    "read",
    "turn",
    "press",
    "use",
    "move",
    "drag",
    "tell",
    "ask",
    "email",
    "remind",
    "schedule",
    "summarize",
    "please",
    "could",
    "would",
    "where",
    "how",
    "why",
    "who",
    "kholo",
    "likho",
    "bhejo",
  ]);

  const APP_NAMES = new Set([
    "notes",
    "notepad",
    "safari",
    "chrome",
    "edge",
    "spotify",
    "mail",
    "outlook",
    "slack",
    "finder",
    "explorer",
    "terminal",
    "powershell",
    "cmd",
    "messages",
    "calendar",
    "music",
    "photos",
    "settings",
    "maps",
    "xcode",
    "vscode",
    "code",
    "cursor",
    "zoom",
    "discord",
    "notion",
    "figma",
    "preview",
    "reminders",
    "whatsapp",
    "brave",
    "firefox",
    "arc",
    "telegram",
    "youtube",
    "gmail",
    "calculator",
    "paint",
  ]);

  const APPROVALS = new Set([
    "yes",
    "yeah",
    "yep",
    "yup",
    "sure",
    "ok",
    "okay",
    "confirm",
    "approved",
    "do it",
    "go ahead",
    "proceed",
    "haan",
    "ha",
    "kar do",
    "theek hai",
  ]);

  const REFUSALS = new Set([
    "no",
    "nope",
    "nah",
    "never",
    "don t",
    "do not",
    "cancel",
    "stop",
    "abort",
    "nahi",
    "mat karo",
    "cancel karo",
  ]);

  const NAME_RE =
    /^\s*(?:(?:hey|hi|okay|ok|yo|ahoj|hallo|hej)[, ]+)?(?:(?:friday|osmo|ozmo|asmo|osmos)[\s.,-]*(?:dive|divé|drive|dyve|dives|died|dajv|dajf|dejv)?|dive)/i;
  const CALL_ONLY_RE = new RegExp(NAME_RE.source + /[\s,.!?:]*$/.source, "i");
  const DIRECT_RE = new RegExp(
    NAME_RE.source + /\b[,.!?: ]+(?=\S)/.source,
    "i",
  );

  function fold(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function key(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  function plain(s) {
    return key(fold(s));
  }

  function kind(text) {
    const k = plain(text);
    if (!k || FILLERS.has(k)) return "ignore";
    if (OFFS.has(k)) return "off";
    return STOPS.has(k) ? "stop" : "request";
  }

  function calls(text) {
    const s = String(text || "");
    if (!NAME_RE.test(s)) return false;
    return CALL_ONLY_RE.test(s);
  }

  function direct(text) {
    const s = String(text || "");
    const m = DIRECT_RE.exec(s);
    if (!m) return null;
    const rest = s.slice(m[0].length);
    if (/^(?:in|into|deep|deeper|bar|down)\b/i.test(rest)) return null;
    return rest || null;
  }

  function points(text) {
    return /\b(this|that|these|those|here|there|pointing|looking at|ye|yeh|woh|ispe|uspe)\b/i.test(
      String(text || ""),
    );
  }

  function corrects(text) {
    const k = key(text);
    if (!k) return false;
    return (
      /^((oh|ok|okay|hey|sorry|please|and|but) )*(no|nope|not|stop|wait|hold on|actually|cancel|don t|do not|never mind|nevermind|i mean|i meant|wrong|instead|rather|leave (it|that)|forget (it|that)|nahi|ruko|sorry)\b|\binstead\b|\bnot (that|this)( one)?$/.test(
        k,
      )
    );
  }

  function follows(text) {
    const k = key(text);
    return /^(and then|then|after (that|this)|next|when|once|phir|fir|uske baad|iske baad)\b/.test(
      k,
    );
  }

  function opensApp(words) {
    const n = words.length;
    if (n < 2 || !APP_NAMES.has(words[n - 1])) return false;
    return (
      words[n - 2] === "open" ||
      words[n - 2] === "launch" ||
      (n >= 3 &&
        words[n - 2] === "to" &&
        (words[n - 3] === "go" || words[n - 3] === "switch"))
    );
  }

  /**
   * Smart adaptive silence wait (seconds) ported from OsmoDive's OpenTalk.pause(after:).
   * - Unfinished trailing conjunction/preposition -> 2.2s
   * - Trailing comma, ellipsis, dash, or verb needing an object -> 1.6s
   * - Bare complete "open <app>" -> 0.6s
   * - Everything else -> 0.8s
   */
  function pauseAfter(text) {
    const words = plain(text).split(" ").filter(Boolean);
    if (words.length === 0) return 0.8;
    const last = words[words.length - 1];
    if (UNFINISHED.has(last)) return 2.2;
    const tail = String(text || "").trim();
    if (
      tail.endsWith(",") ||
      tail.endsWith("...") ||
      tail.endsWith("\u2026") ||
      tail.endsWith("-")
    ) {
      return 1.6;
    }
    if (NEEDS_OBJECT.has(last)) return 1.6;
    return opensApp(words) ? 0.6 : 0.8;
  }

  function refuses(text) {
    const p = plain(text);
    return REFUSALS.has(p) || kind(text) === "stop";
  }

  function approves(text) {
    return APPROVALS.has(plain(text));
  }

  return {
    fold,
    key,
    plain,
    kind,
    calls,
    direct,
    points,
    corrects,
    follows,
    pauseAfter,
    refuses,
    approves,
  };
});

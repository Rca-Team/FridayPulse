const fs = require("node:fs");
const path = require("node:path");

const MAX_RULES = 30;
const MAX_APPS = 20;
const MAX_WORKFLOWS = 25;

// Never store credentials, tokens, passwords, OTPs, or long raw payloads.
const SENSITIVE_PATTERN =
  /\b(?:password|passcode|pin|otp|token|secret|api[_ ]?key|bearer|ssn|cvv|credential)\b|पासवर्ड|ओटीपी|[\w-]{28,}/iu;

const PREFERENCE_SIGNAL =
  /\b(?:remember(?: that)?|always|hamesha|prefer|never|don't|do not|mat karna|yaad rakh(?:na)?|mera naam|my name is|use profile|default to)\b/iu;

const CORRECTION_SIGNAL =
  /\b(?:wrong|galat|nahi|not like that|aise nahi|instead|next time|agali baar|agli baar)\b/iu;

function cleanText(value, limit = 180) {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
  if (!cleaned || SENSITIVE_PATTERN.test(cleaned)) return "";
  return cleaned.slice(0, limit);
}

/**
 * Local personalization and feedback-learning store for Friday.
 * Tracks frequent apps, workflow habits, and explicit user feedback/preferences
 * so every turn adapts to the user's style and corrections.
 */
class Personalization {
  constructor() {
    this.file = null;
    this.data = {
      userName: "",
      appCounts: {},
      feedbackRules: [],
      workflows: [],
      stats: { totalTasks: 0, successes: 0, corrections: 0 },
    };
  }

  init(filePath) {
    this.file = filePath;
    if (!filePath) return;
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (raw && typeof raw === "object") {
        this.data = {
          userName: cleanText(raw.userName || "", 60),
          appCounts:
            raw.appCounts && typeof raw.appCounts === "object"
              ? { ...raw.appCounts }
              : {},
          feedbackRules: Array.isArray(raw.feedbackRules)
            ? raw.feedbackRules.slice(-MAX_RULES)
            : [],
          workflows: Array.isArray(raw.workflows)
            ? raw.workflows.slice(-MAX_WORKFLOWS)
            : [],
          stats: {
            totalTasks: Number(raw.stats?.totalTasks) || 0,
            successes: Number(raw.stats?.successes) || 0,
            corrections: Number(raw.stats?.corrections) || 0,
          },
        };
      }
    } catch {
      // Fresh profile on first run.
    }
  }

  flush() {
    if (!this.file) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), "utf8");
    } catch {
      // Non-fatal if disk write is unavailable.
    }
  }

  recordApp(appName) {
    const clean = cleanText(appName, 60);
    if (!clean) return;
    this.data.appCounts[clean] = (this.data.appCounts[clean] || 0) + 1;
    const entries = Object.entries(this.data.appCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_APPS);
    this.data.appCounts = Object.fromEntries(entries);
    this.flush();
  }

  addFeedback(ruleText, kind = "preference") {
    const rule = cleanText(ruleText, 180);
    if (!rule) return false;
    const nameMatch = rule.match(/(?:my name is|mera naam)\s+([a-zA-Z\u0900-\u097F]+)/i);
    if (nameMatch?.[1]) {
      this.data.userName = nameMatch[1].slice(0, 40);
    }
    const existing = this.data.feedbackRules.find(
      (r) => r.rule.toLowerCase() === rule.toLowerCase(),
    );
    if (existing) {
      existing.hits = (existing.hits || 1) + 1;
      existing.at = Date.now();
      existing.kind = kind;
    } else {
      this.data.feedbackRules.push({ rule, kind, at: Date.now(), hits: 1 });
      if (this.data.feedbackRules.length > MAX_RULES) {
        this.data.feedbackRules.shift();
      }
    }
    if (kind === "correction") this.data.stats.corrections += 1;
    this.flush();
    return true;
  }

  learnInteraction(input, outcomeMessage = "", outcomeKind = "done", activeApp = "") {
    const text = cleanText(input, 200);
    if (!text) return;
    this.data.stats.totalTasks += 1;
    if (outcomeKind === "done") this.data.stats.successes += 1;
    if (activeApp) this.recordApp(activeApp);

    if (PREFERENCE_SIGNAL.test(text)) {
      this.addFeedback(text, "preference");
    } else if (CORRECTION_SIGNAL.test(text)) {
      this.addFeedback(text, "correction");
    }

    if (outcomeKind === "done" && text.length >= 6) {
      const idx = this.data.workflows.findIndex(
        (w) => w.text.toLowerCase() === text.toLowerCase(),
      );
      if (idx >= 0) {
        this.data.workflows[idx].count += 1;
        this.data.workflows[idx].at = Date.now();
      } else {
        this.data.workflows.push({ text, count: 1, at: Date.now() });
        this.data.workflows.sort((a, b) => b.count - a.count || b.at - a.at);
        if (this.data.workflows.length > MAX_WORKFLOWS) {
          this.data.workflows.length = MAX_WORKFLOWS;
        }
      }
    }
    this.flush();
  }

  topApps(limit = 5) {
    return Object.entries(this.data.appCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([name]) => name);
  }

  summarize() {
    const parts = [];
    if (this.data.userName) parts.push(`User: ${this.data.userName}`);
    const apps = this.topApps(5);
    if (apps.length) parts.push(`Frequent apps: ${apps.join(", ")}`);
    const rules = this.data.feedbackRules
      .slice(-6)
      .map((r) => r.rule);
    if (rules.length) parts.push(`Learned preferences & feedback: ${rules.join(" | ")}`);
    const frequent = this.data.workflows
      .filter((w) => w.count >= 2)
      .slice(0, 4)
      .map((w) => w.text);
    if (frequent.length) parts.push(`Common tasks: ${frequent.join("; ")}`);
    return parts.join(" · ");
  }

  exportData() {
    return { ...this.data, topApps: this.topApps(8) };
  }

  clear() {
    this.data = {
      userName: "",
      appCounts: {},
      feedbackRules: [],
      workflows: [],
      stats: { totalTasks: 0, successes: 0, corrections: 0 },
    };
    this.flush();
  }
}

module.exports = { Personalization };

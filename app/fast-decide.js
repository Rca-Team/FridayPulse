const { local, declinedAction } = require("./commands");
const { parsePrintIntent } = require("./print");
const { needsReview } = require("./controls/guard");

const INCOMPLETE_TAIL =
  /\b(?:open|launch|start|click|tap|type|write|likho|press|go|switch|close|delete|search|for|to|in|on|aur|phir|and|then)$/i;

const SAFE_FAST_CHORDS = new Set([
  "primary+c",
  "primary+v",
  "primary+a",
  "primary+z",
  "primary+shift+z",
  "primary+s",
  "primary+f",
  "primary+shift+f",
  "primary+r",
  "primary+=",
  "primary+-",
  "primary+0",
  "primary+t",
  "primary+shift+t",
  "primary+shift+n",
  "primary+shift+o",
  "primary+shift+a",
  "primary+shift+i",
  "primary+shift+p",
  "primary+p",
  "primary+h",
  "primary+j",
  "primary+d",
  "primary+b",
  "primary+l",
  "primary+[",
  "primary+]",
  "ctrl+tab",
  "ctrl+shift+tab",
  "ctrl+shift+escape",
  "ctrl+meta+d",
  "alt+left",
  "alt+right",
  "meta+i",
  "meta+v",
  "meta+shift+s",
  "meta+x",
  "meta+tab",
  "meta+.",
  "pagedown",
  "pageup",
  "enter",
  "escape",
]);

/**
 * Fast Decision Engine (For me? Done? Risky? Stale?)
 * Evaluates partial or final transcripts while the user speaks so unambiguous
 * in-app actions execute in <50ms without waiting for a heavy planner roundtrip.
 */
class FastDecider {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.generation = 0;
    this.lastKey = "";
    this.lastAt = 0;
  }

  reset() {
    this.generation++;
    this.lastKey = "";
    this.lastAt = 0;
  }

  evaluate(
    transcript,
    { language = "auto", platform = process.platform, generation = this.generation, isPartial = true } = {},
  ) {
    const start = this.now();
    const raw = typeof transcript === "string" ? transcript.trim() : "";

    // 1. Stale check (generation mismatch or empty)
    if (!raw || generation !== this.generation) {
      return { decision: "ignore", reason: "stale", latencyMs: this.now() - start };
    }

    // 2. For me? (reject negations and non-command chatter)
    if (declinedAction(raw)) {
      return { decision: "ignore", reason: "not_for_me", latencyMs: this.now() - start };
    }

    const normalized = raw.toLowerCase().replace(/[.!?।]+$/u, "").replace(/\s+/g, " ").trim();
    if (isPartial && INCOMPLETE_TAIL.test(normalized)) {
      return { decision: "defer", reason: "incomplete", latencyMs: this.now() - start };
    }

    // 3. Done? (complete unambiguous in-app action or wireless print)
    const printIntent = parsePrintIntent(raw);
    if (printIntent) {
      const key = "print:" + (printIntent.printerHint || "default");
      if (this.isDuplicate(key)) {
        return { decision: "ignore", reason: "stale_duplicate", latencyMs: this.now() - start };
      }
      this.mark(key);
      return {
        decision: "act",
        printIntent,
        risky: false,
        reason: "fast_print",
        latencyMs: this.now() - start,
      };
    }

    const step = local(raw, language, platform);
    if (!step) {
      return { decision: "defer", reason: "needs_planner", latencyMs: this.now() - start };
    }

    // Only auto-execute fast, non-destructive in-app steps on partial transcripts
    const fastActions = new Set(["press", "scroll", "save_screenshot"]);
    if (isPartial && !fastActions.has(step.action)) {
      return { decision: "defer", reason: "wait_final", latencyMs: this.now() - start };
    }

    // 4. Risky? (route irreversible/destructive actions to Safety Gate)
    const isSafeFast =
      step.action === "scroll" ||
      (step.action === "press" && SAFE_FAST_CHORDS.has(step.text));
    const risky =
      (!isSafeFast && needsReview(step)) ||
      /\b(?:send|pay|buy|order|delete|remove|erase|close|quit|exit|cut|format|submit)\b/i.test(
        normalized,
      );
    if (risky) {
      return {
        decision: "safety_gate",
        step,
        risky: true,
        reason: "risky_action",
        latencyMs: this.now() - start,
      };
    }

    const key = `${step.action}:${step.text || ""}`;
    if (this.isDuplicate(key)) {
      return { decision: "ignore", reason: "stale_duplicate", latencyMs: this.now() - start };
    }
    this.mark(key);

    return {
      decision: "act",
      step,
      risky: false,
      reason: "fast_in_app",
      latencyMs: this.now() - start,
    };
  }

  isDuplicate(key) {
    return key === this.lastKey && this.now() - this.lastAt < 1800;
  }

  mark(key) {
    this.lastKey = key;
    this.lastAt = this.now();
  }
}

module.exports = { FastDecider };

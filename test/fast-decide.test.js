const { test } = require("node:test");
const assert = require("node:assert/strict");
const { FastDecider } = require("../app/fast-decide");

test("FastDecider executes unambiguous in-app commands immediately while speaking", () => {
  let t = 1000;
  const decider = new FastDecider(() => t);
  const res = decider.evaluate("copy karo", { isPartial: true });
  assert.equal(res.decision, "act");
  assert.equal(res.step.action, "press");
  assert.equal(res.step.text, "primary+c");
  assert.equal(res.risky, false);
});

test("FastDecider defers incomplete tails and non-fast commands to the planner", () => {
  const decider = new FastDecider(() => 1000);
  assert.equal(decider.evaluate("open", { isPartial: true }).decision, "defer");
  assert.equal(
    decider.evaluate("open chrome and search", { isPartial: true }).decision,
    "defer",
  );
});

test("FastDecider blocks negations and suppresses stale duplicate partials", () => {
  let t = 1000;
  const decider = new FastDecider(() => t);
  assert.equal(
    decider.evaluate("don't scroll down", { isPartial: true }).decision,
    "ignore",
  );
  assert.equal(
    decider.evaluate("scroll down", { isPartial: true }).decision,
    "act",
  );
  t += 300;
  assert.equal(
    decider.evaluate("scroll down", { isPartial: true }).decision,
    "ignore",
  );
  t += 2000;
  assert.equal(
    decider.evaluate("scroll down", { isPartial: true }).decision,
    "act",
  );
});

test("FastDecider recognizes wireless print intent on the fast path", () => {
  const decider = new FastDecider(() => 1000);
  const res = decider.evaluate("Friday, wireless print karo", { isPartial: true });
  assert.equal(res.decision, "act");
  assert.deepEqual(res.printIntent, { printerHint: "" });
});

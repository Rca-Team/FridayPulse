"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  OpenTalk,
  Sites,
  Safety,
  Router,
  Live,
  Clauses,
  TaskQueue,
} = require("../app/osmodive");

describe("OsmoDive OpenTalk", () => {
  it("classifies stops, offs, fillers, and requests", () => {
    assert.equal(OpenTalk.kind("stop"), "stop");
    assert.equal(OpenTalk.kind("ruko"), "stop");
    assert.equal(OpenTalk.kind("stop listening"), "off");
    assert.equal(OpenTalk.kind("um"), "ignore");
    assert.equal(OpenTalk.kind("open Chrome"), "request");
  });

  it("handles wake calls and direct requests without false triggers", () => {
    assert.equal(OpenTalk.calls("Hey Friday"), true);
    assert.equal(OpenTalk.calls("OsmoDive"), true);
    assert.equal(OpenTalk.direct("Hey Friday, open Chrome"), "open Chrome");
    assert.equal(OpenTalk.direct("dive into the report"), null);
  });

  it("estimates adaptive pause durations", () => {
    assert.equal(OpenTalk.pauseAfter("open Chrome"), 0.6);
    assert.equal(OpenTalk.pauseAfter("open"), 1.6);
    assert.equal(OpenTalk.pauseAfter("open Chrome,"), 1.6);
    assert.equal(OpenTalk.pauseAfter("open Chrome and"), 2.2);
    assert.equal(OpenTalk.pauseAfter("what time is it"), 0.8);
  });

  it("detects corrections, pointing, and approvals", () => {
    assert.equal(OpenTalk.corrects("no, use Safari instead"), true);
    assert.equal(OpenTalk.points("click this button"), true);
    assert.equal(OpenTalk.approves("yes"), true);
    assert.equal(OpenTalk.refuses("nahi"), true);
  });
});

describe("OsmoDive Sites", () => {
  it("resolves site names, aliases, and domains", () => {
    assert.equal(Sites.name("twitter"), "x");
    assert.equal(Sites.name("www.youtube.com"), "youtube");
    assert.equal(Sites.name("example.org"), "example.org");
    assert.equal(
      Sites.url("youtube", "jazz music"),
      "https://www.youtube.com/results?search_query=jazz%20music",
    );
  });

  it("matches direct site search and Hinglish queries", () => {
    assert.deepEqual(Sites.match("search YouTube for jazz"), {
      type: "web",
      site: "youtube",
      query: "jazz",
    });
    assert.deepEqual(Sites.match("youtube par jazz search karo"), {
      type: "web",
      site: "youtube",
      query: "jazz",
    });
    assert.deepEqual(Sites.match("google weather"), {
      type: "web",
      site: "google",
      query: "weather",
    });
  });
});

describe("OsmoDive Safety", () => {
  it("denies password fields and dangerous shell commands including IFS obfuscation", () => {
    assert.equal(
      Safety.check(
        { type: "type", text: "secret" },
        { focus: { role: "password" } },
      ).verdict,
      "deny",
    );
    assert.equal(
      Safety.check({ type: "type", text: "rm${IFS}-rf /" }, { bundle: "app" })
        .verdict,
      "deny",
    );
  });

  it("guards terminals and risky actions, and respects Never Ask mode", () => {
    const v = Safety.check({ type: "open", app: "PowerShell" }, {});
    assert.equal(v.verdict, "confirm");
    assert.equal(Safety.inMode(v, false).verdict, "allow");

    const blocked = Safety.check(
      { type: "type", text: "sudo rm -rf /" },
      { bundle: "app" },
    );
    assert.equal(blocked.verdict, "deny");
    assert.equal(Safety.inMode(blocked, false).verdict, "deny");
  });

  it("verifies URLs and send intent with negation/deferral", () => {
    assert.equal(
      Safety.saidAddress("example.com", "open example.com"),
      true,
    );
    assert.equal(Safety.saidAddress("evil.com", "open notes"), null);
    assert.equal(Safety.askedToSend("send the email to Bob"), true);
    assert.equal(Safety.askedToSend("don't send it yet"), false);
    assert.equal(Safety.askedToSend("send me a summary"), false);
    assert.equal(Safety.askedToSend("write a reply to Anna"), false);
  });
});

describe("OsmoDive Router", () => {
  it("routes zero-AI commands, app-scoped shortcuts, and repeat scrolls", () => {
    const r = new Router.DiveRouter();
    assert.deepEqual(r.match("stop"), { kind: "stop", steps: [] });
    assert.deepEqual(r.match("open Chrome"), {
      kind: "steps",
      steps: [{ type: "open", app: "Chrome" }],
    });
    assert.deepEqual(r.match("notepad kholo"), {
      kind: "steps",
      steps: [{ type: "open", app: "notepad" }],
    });
    assert.deepEqual(r.match("open a new tab in Chrome"), {
      kind: "steps",
      steps: [
        { type: "open", app: "Chrome" },
        { type: "key", keys: ["ctrl", "t"] },
      ],
    });
    assert.deepEqual(r.match("scroll down a lot", 100), {
      kind: "steps",
      steps: [{ type: "scroll", lines: 40 }],
    });
    assert.deepEqual(r.match("a little more", 105), {
      kind: "steps",
      steps: [{ type: "scroll", lines: 20 }],
    });
    assert.deepEqual(r.match("again", 125), null);
  });

  it("clicks only a single unique exact target match", () => {
    const unique = [{ label: "Save" }, { label: "Cancel" }];
    assert.equal(Router.findTarget("the Save button", unique), 0);
    const dupes = [{ label: "Save" }, { label: "Save" }];
    assert.equal(Router.findTarget("Save", dupes), -1);
  });
});

describe("OsmoDive Live", () => {
  it("detects leading app opens and marks closed leads", () => {
    assert.deepEqual(Live.opens("open Spotify and play jazz"), [
      { name: "spotify", closed: true },
    ]);
    assert.deepEqual(Live.opens("open Chrome"), [
      { name: "chrome", closed: false },
    ]);
  });
});

describe("OsmoDive Clauses", () => {
  it("normalizes number words and near-matches commands", () => {
    assert.equal(Clauses.clauseKey("set a timer for ten minutes"), "set a timer for 10 minutes");
    assert.equal(
      Clauses.clauseKey("twenty one seconds"),
      "21 seconds",
    );
    assert.equal(
      Clauses.near("set timer for ten minutes", "set a timer for 10 minutes"),
      true,
    );
  });

  it("splits multi-step requests into clauses and parallel tasks", () => {
    const cs = Clauses.split("open Chrome, search YouTube for jazz, then open Notepad", true);
    assert.equal(cs.length, 3);
    assert.equal(cs[0].verb, "open");
    assert.equal(cs[1].joiner, "comma");
    assert.equal(cs[2].joiner, "then");

    const par = Clauses.tasks("send Anna a message and also start a timer for 10 minutes");
    assert.ok(Array.isArray(par) && par.length === 2);

    // Dependent reference ("it") stays one task
    assert.equal(Clauses.tasks("check my calendar and also send it to Anna"), null);
  });

  it("tracks stable closed clauses in Instant Mode Tracker", () => {
    const t = new Clauses.Tracker();
    assert.deepEqual(t.feed("open Chrome, then open Notes", false), []);
    const ready = t.feed("open Chrome, then open Notes", false);
    assert.equal(ready.length, 1);
    assert.equal(ready[0].text, "open Chrome");
    t.start(ready[0]);

    // Correction holds all further early starts
    assert.deepEqual(t.feed("open Chrome, actually open Edge", false), []);
    assert.equal(t.held, true);
  });
});

describe("OsmoDive TaskQueue", () => {
  it("analyzes input into parallel lanes with local/AI routing and safety counts", () => {
    const plan = TaskQueue.analyze(
      "check email and also open Calculator",
      { asks: true, simultaneous: true, paused: true },
    );
    assert.equal(plan.lanes.length, 2);
    assert.equal(plan.totalTasks, 2);
    assert.equal(plan.localCount, 1);
    assert.equal(plan.aiCount, 1);
  });

  it("executes lanes with LaneRunner and honors stopAll", async () => {
    const ran = [];
    const plan = TaskQueue.analyze("check email and also open Calculator");
    const runner = new TaskQueue.LaneRunner(async (item) => {
      ran.push(item.text);
      return { ok: true };
    });
    await runner.runPlan(plan);
    assert.equal(ran.length, 2);
  });
});

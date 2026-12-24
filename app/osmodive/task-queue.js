(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./clauses"),
      require("./router"),
      require("./safety"),
      require("./opentalk"),
    );
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.TaskQueue = factory(
      root.OsmoDive.Clauses,
      root.OsmoDive.Router,
      root.OsmoDive.Safety,
      root.OsmoDive.OpenTalk,
    );
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function (Clauses, Router, Safety, OpenTalk) {
    "use strict";

    const MAX_PARALLEL = 3;

    /**
     * Live planner that turns a raw request into parallel lanes of analyzed tasks
     * (zero-AI local steps vs AI-planned steps + safety verdicts) in <1ms.
     */
    function analyze(text, options = {}) {
      const { asks = true, simultaneous = true, paused = true } = options;
      const raw = String(text || "").trim();
      if (!raw) {
        return {
          text: "",
          intent: "ignore",
          pauseSec: 0.8,
          correction: false,
          lanes: [],
          totalTasks: 0,
          localCount: 0,
          aiCount: 0,
          riskyCount: 0,
        };
      }

      const router = new Router.DiveRouter();
      const intent = OpenTalk.kind(raw);
      const pauseSec = OpenTalk.pauseAfter(raw);
      const rawGroups = simultaneous
        ? Clauses.taskGroups(raw, paused)
        : [
            {
              lane: 0,
              text: raw,
              clauses: Clauses.split(raw, paused),
              parallel: false,
            },
          ];

      let localCount = 0;
      let aiCount = 0;
      let riskyCount = 0;
      let seqId = 0;

      const lanes = rawGroups.slice(0, MAX_PARALLEL).map((g, laneIdx) => {
        const items = g.clauses.map((c) => {
          const id = ++seqId;
          const match = router.match(c.text);
          const isLocal = !!match && match.kind === "steps";
          let safety = Safety.assessClause(c.text);
          let stepSummary = "";

          if (isLocal) {
            localCount++;
            stepSummary = match.steps.map(Router.formatStep).join(" → ");
            for (const s of match.steps) {
              const v = Safety.check(s, { request: c.text });
              if (v.verdict === "deny") {
                safety = v;
                break;
              }
              if (v.verdict === "confirm") {
                safety = v;
              }
            }
          } else if (match && match.kind === "stop") {
            localCount++;
            stepSummary = "stop all";
            safety = { verdict: "allow", reason: "" };
          } else {
            aiCount++;
          }

          const effectiveSafety = Safety.inMode(safety, asks);
          if (effectiveSafety.verdict !== "allow") riskyCount++;

          return {
            id,
            lane: laneIdx,
            text: c.text,
            key: c.key,
            joiner: c.joiner,
            verb: c.verb,
            closed: c.closed,
            dictates: c.dictates,
            corrects: c.corrects,
            earlyOk: Clauses.early(c),
            route: match ? "local" : "ai",
            match,
            stepSummary,
            safety: effectiveSafety,
            rawSafety: safety,
            status:
              effectiveSafety.verdict === "deny"
                ? "blocked"
                : c.corrects
                  ? "correction"
                  : "ready",
          };
        });

        return {
          lane: laneIdx,
          parallel: rawGroups.length > 1,
          text: g.text,
          items,
        };
      });

      return {
        text: raw,
        intent,
        pauseSec,
        correction: lanes.some((l) => l.items.some((i) => i.corrects)),
        lanes,
        totalTasks: seqId,
        localCount,
        aiCount,
        riskyCount,
      };
    }

    /**
     * Concurrent task runner supporting up to 3 parallel lanes with per-app locking.
     */
    class LaneRunner {
      constructor(execute, onChange = () => {}) {
        this.execute = execute;
        this.onChange = onChange;
        this.busyApps = new Set();
        this.stopped = false;
        this.running = 0;
      }

      stopAll() {
        this.stopped = true;
        this.onChange({ type: "stopped" });
      }

      async runPlan(plan) {
        this.stopped = false;
        this.busyApps.clear();
        const lanePromises = plan.lanes.map((lane) => this.runLane(lane));
        await Promise.all(lanePromises);
        return { stopped: this.stopped };
      }

      async runLane(lane) {
        for (const item of lane.items) {
          if (this.stopped) {
            item.status = "stopped";
            this.onChange({ type: "item", item });
            continue;
          }
          if (item.safety.verdict === "deny") {
            item.status = "blocked";
            this.onChange({ type: "item", item });
            continue;
          }
          const appKey = this.appLockKey(item);
          if (appKey) {
            while (this.busyApps.has(appKey) && !this.stopped) {
              item.status = "waiting";
              this.onChange({ type: "item", item });
              await new Promise((r) => setTimeout(r, 40));
            }
            if (this.stopped) {
              item.status = "stopped";
              this.onChange({ type: "item", item });
              continue;
            }
            this.busyApps.add(appKey);
          }

          this.running++;
          item.status = "running";
          this.onChange({ type: "item", item });
          try {
            const res = await this.execute(item);
            item.status = this.stopped
              ? "stopped"
              : res && res.ok === false
                ? "error"
                : "done";
            if (res && res.note) item.note = res.note;
          } catch (err) {
            item.status = "error";
            item.note = err?.message || "Failed";
          } finally {
            this.running--;
            if (appKey) this.busyApps.delete(appKey);
            this.onChange({ type: "item", item });
          }
        }
      }

      appLockKey(item) {
        if (item.match && item.match.steps) {
          const open = item.match.steps.find((s) => s.type === "open");
          if (open && open.app) return open.app.toLowerCase();
          const web = item.match.steps.find((s) => s.type === "web");
          if (web && web.site) return `web:${web.site.toLowerCase()}`;
        }
        return null;
      }
    }

    return { MAX_PARALLEL, analyze, LaneRunner };
  },
);

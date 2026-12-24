(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./opentalk"));
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.Clauses = factory(root.OsmoDive.OpenTalk);
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function (OpenTalk) {
    "use strict";

    // Ported directly from OsmoDive Sources/DiveCore/Clauses.swift
    const VERBS = new Set([
      "open",
      "launch",
      "start",
      "quit",
      "close",
      "reply",
      "respond",
      "send",
      "message",
      "text",
      "email",
      "call",
      "facetime",
      "search",
      "find",
      "look",
      "google",
      "play",
      "pause",
      "resume",
      "skip",
      "set",
      "turn",
      "switch",
      "go",
      "click",
      "press",
      "scroll",
      "type",
      "write",
      "make",
      "create",
      "add",
      "remind",
      "schedule",
      "book",
      "check",
      "show",
      "read",
      "copy",
      "paste",
      "save",
      "download",
      "delete",
      "remove",
      "move",
      "rename",
      "share",
      "mute",
      "unmute",
      "take",
      "put",
      "select",
      "minimize",
      "maximize",
      "hide",
      "mark",
      "archive",
      "forward",
      "print",
      "undo",
      "tell",
      "say",
      "ask",
      "note",
      "bring",
      "pull",
      "zoom",
      "empty",
      // Hinglish verbs
      "kholo",
      "likho",
      "bhejo",
      "band",
      "chalao",
    ]);

    const STRONG = new Set([
      "open",
      "launch",
      "quit",
      "search",
      "google",
      "set",
      "turn",
      "switch",
      "remind",
      "schedule",
    ]);

    const NAMED = new Set([
      "search",
      "find",
      "look",
      "google",
      "play",
      "click",
      "press",
      "select",
      "choose",
      "tap",
    ]);

    const APPS = new Set([
      "open",
      "launch",
      "set",
      "start",
      "turn",
      "remind",
      "schedule",
      "send",
      "text",
      "message",
      "email",
    ]);

    const ALSO_AFTER_MESSAGE = new Set([
      ...STRONG,
      "start",
      "play",
      "check",
      "send",
      "email",
      "message",
      "text",
    ]);

    const CONTENT = new Set([
      "say",
      "type",
      "write",
      "tell",
      "ask",
      "add",
      "put",
      "mention",
      "paste",
      "click",
      "press",
      "select",
      "scroll",
      "read",
      "copy",
      "save",
    ]);

    const DICTATION = new Set([
      "say",
      "saying",
      "says",
      "type",
      "typing",
      "write",
      "writing",
      "tell",
      "telling",
      "ask",
      "asking",
      "called",
      "named",
      "titled",
    ]);

    const MESSAGES = new Set([
      "reply",
      "respond",
      "message",
      "text",
      "email",
      "send",
      "tell",
      "let",
      "write",
      "remind",
      "note",
      "answer",
      "ask",
    ]);

    const FILLERS = new Set([
      "please",
      "also",
      "just",
      "now",
      "quickly",
      "kindly",
      "ok",
      "okay",
      "so",
      "lets",
      "let's",
      "hey",
      "hi",
      "um",
      "uh",
      "oh",
      "and",
      "well",
      "alright",
    ]);

    const ASKS = [
      ["can", "you"],
      ["could", "you"],
      ["would", "you"],
      ["you", "can"],
      ["i", "want", "you", "to"],
      ["go", "ahead", "and"],
    ];

    const THENS = [
      ["and", "after", "that"],
      ["and", "then"],
      ["and", "next"],
      ["and", "afterwards"],
      ["after", "that"],
      ["aur", "phir"],
      ["aur", "fir"],
      ["uske", "baad"],
      ["iske", "baad"],
      ["then"],
      ["next"],
      ["afterwards"],
      ["phir"],
      ["fir"],
    ];

    const ALSOS = [
      ["and", "at", "the", "same", "time"],
      ["at", "the", "same", "time"],
      ["and", "meanwhile"],
      ["and", "also"],
      ["aur", "saath", "hi"],
      ["saath", "mein"],
      ["meanwhile"],
      ["also"],
    ];

    const FIXES = [
      ["no", "wait"],
      ["no", "no"],
      ["no", "sorry"],
      ["scratch", "that"],
      ["i", "mean"],
      ["i", "meant"],
      ["actually"],
    ];

    const FIXES_AFTER_STOP = new Set([
      "no",
      "not",
      "nope",
      "stop",
      "cancel",
      "instead",
      "wait",
      "sorry",
      "rather",
    ]);

    const PAUSE_ENDS = new Set([
      "close",
      "quit",
      "mute",
      "unmute",
      "pause",
      "resume",
      "skip",
      "scroll",
      "minimize",
      "maximize",
      "hide",
      "save",
      "undo",
      "copy",
      "paste",
    ]);

    const BARE = new Set([
      "undo",
      "save",
      "pause",
      "resume",
      "skip",
      "mute",
      "unmute",
      "paste",
      "copy",
    ]);

    const UNITS = {
      zero: 0,
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
      eleven: 11,
      twelve: 12,
      thirteen: 13,
      fourteen: 14,
      fifteen: 15,
      sixteen: 16,
      seventeen: 17,
      eighteen: 18,
      nineteen: 19,
    };

    const TENS = {
      twenty: 20,
      thirty: 30,
      forty: 40,
      fifty: 50,
      sixty: 60,
      seventy: 70,
      eighty: 80,
      ninety: 90,
    };

    const LIGHT = new Set([
      "a",
      "an",
      "the",
      "please",
      "my",
      "me",
      "for",
      "to",
      "on",
      "in",
      "up",
      "can",
      "you",
      "just",
      "now",
      "some",
      "and",
      "then",
      "also",
      "app",
    ]);

    const POINTERS = new Set([
      "it",
      "its",
      "that",
      "this",
      "them",
      "they",
      "those",
      "these",
      "there",
      "here",
      "him",
      "her",
      "his",
      "same",
      "result",
      "results",
      "one",
      "ones",
    ]);

    const SETUP = new Set([
      "open",
      "launch",
      "go",
      "switch",
      "select",
      "copy",
      "click",
      "press",
      "find",
      "look",
      "bring",
      "pull",
    ]);

    const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;

    function tokenize(text) {
      const s = String(text || "");
      const out = [];
      let m;
      WORD_RE.lastIndex = 0;
      while ((m = WORD_RE.exec(s)) !== null) {
        const start = m.index;
        const end = start + m[0].length;
        const prevEnd = out.length ? out[out.length - 1].end : 0;
        out.push({
          key: m[0].toLowerCase().replace(/’/g, "'"),
          start,
          end,
          gap: s.slice(prevEnd, start).trim(),
        });
      }
      return out;
    }

    function startsWithSeq(w, i, seq) {
      if (i + seq.length > w.length) return false;
      for (let j = 0; j < seq.length; j++) {
        if (w[i + j].key !== seq[j]) return false;
      }
      return true;
    }

    function findCommand(w, i) {
      while (i < w.length) {
        if (FILLERS.has(w[i].key)) {
          i++;
          continue;
        }
        const ask = ASKS.find((seq) => startsWithSeq(w, i, seq));
        if (ask) {
          i += ask.length;
          continue;
        }
        break;
      }
      return i < w.length && VERBS.has(w[i].key) ? i : -1;
    }

    /**
     * Normalize words and convert number words to digits:
     * "ten minutes" == "10 minutes", "twenty one" == "21", "a hundred" == "100".
     */
    function clauseKey(s) {
      const w = OpenTalk.key(s).split(" ").filter(Boolean);
      const out = [];
      let i = 0;
      while (i < w.length) {
        if (Object.hasOwn(TENS, w[i])) {
          const t = TENS[w[i]];
          if (i + 1 < w.length && Object.hasOwn(UNITS, w[i + 1])) {
            const u = UNITS[w[i + 1]];
            if (u > 0 && u < 10) {
              out.push(String(t + u));
              i += 2;
              continue;
            }
          }
          out.push(String(t));
          i++;
        } else if (Object.hasOwn(UNITS, w[i])) {
          out.push(String(UNITS[w[i]]));
          i++;
        } else if (w[i] === "hundred") {
          if (
            out.length &&
            (out[out.length - 1] === "a" || out[out.length - 1] === "1")
          ) {
            out.pop();
          }
          out.push("100");
          i++;
        } else {
          out.push(w[i]);
          i++;
        }
      }
      return out.join(" ");
    }

    function near(a, b) {
      const core = (s) =>
        clauseKey(s)
          .split(" ")
          .filter((x) => x && !LIGHT.has(x));
      const x = core(a);
      const y = core(b);
      if (!x.length || x.length !== y.length || !VERBS.has(x[0])) return false;
      return x.every((v, i) => v === y[i]);
    }

    function isCorrectionClause(clause) {
      return (
        clause.joiner === "correction" ||
        OpenTalk.corrects(clause.text) ||
        OpenTalk.kind(clause.text) === "stop"
      );
    }

    function boundary(w, i, from, verb, dictates) {
      const gap = w[i].gap;
      const hasStop = /[.;!?…]/.test(gap);
      const hasComma = gap.includes(",") || gap.includes("—");

      if (!dictates || hasStop || hasComma) {
        const fix = FIXES.find((seq) => startsWithSeq(w, i, seq));
        if (fix && (!dictates || fix.length > 1)) {
          return { next: i, joiner: "correction", skip: 0 };
        }
        if ((hasStop || hasComma) && FIXES_AFTER_STOP.has(w[i].key) && !dictates) {
          return { next: i, joiner: "correction", skip: 0 };
        }
      }

      if (verb && MESSAGES.has(verb)) {
        const c = ALSOS.find((seq) => startsWithSeq(w, i, seq));
        if (c) {
          const n = findCommand(w, i + c.length);
          if (n >= 0 && ALSO_AFTER_MESSAGE.has(w[n].key)) {
            return { next: n, joiner: "also", skip: n - i };
          }
        }
        return null;
      }

      for (const [list, joiner] of [
        [THENS, "then"],
        [ALSOS, "also"],
      ]) {
        const need = !dictates
          ? VERBS
          : joiner === "also"
            ? ALSO_AFTER_MESSAGE
            : STRONG;
        const c = list.find((seq) => startsWithSeq(w, i, seq));
        if (c) {
          const v = findCommand(w, i + c.length);
          if (v >= 0 && need.has(w[v].key)) {
            return { next: v, joiner, skip: v - i };
          }
        }
      }

      const need = dictates ? STRONG : VERBS;
      const own = verb ? findCommand(w, from) : -1;
      if (own < 0 || own >= i) return null;

      if (w[i].key === "and" && !dictates && i - own >= 2) {
        const v = findCommand(w, i + 1);
        if (
          v >= 0 &&
          !CONTENT.has(w[v].key) &&
          (!NAMED.has(verb || "") || APPS.has(w[v].key)) &&
          (v + 1 < w.length || BARE.has(w[v].key))
        ) {
          return { next: v, joiner: "and", skip: v - i };
        }
      }

      if (hasStop) {
        const v = findCommand(w, i);
        if (v >= 0 && need.has(w[v].key)) {
          return { next: v, joiner: "sentence", skip: v - i };
        }
      }

      if (hasComma && !dictates) {
        const v = findCommand(w, i);
        if (v >= 0 && !CONTENT.has(w[v].key)) {
          return { next: v, joiner: "comma", skip: v - i };
        }
      }

      return null;
    }

    /**
     * Split a spoken or typed request into discrete ordered clauses.
     */
    function split(text, paused = false) {
      const s = String(text || "");
      const w = tokenize(s);
      if (!w.length) return [];

      const out = [];
      let from = 0;
      let joiner = "start";
      const firstCmd = findCommand(w, 0);
      let verb = firstCmd >= 0 ? w[firstCmd].key : null;
      let dictates = verb ? MESSAGES.has(verb) : false;

      function close(end, closer) {
        if (end <= from) return;
        const slice = s.slice(w[from].start, w[end - 1].end);
        const c = {
          text: slice,
          key: clauseKey(slice),
          joiner,
          closer,
          closed: closer !== null,
          verb,
          dictates,
          at: w[from].start,
        };
        c.corrects = isCorrectionClause(c);
        out.push(c);
      }

      let i = 0;
      while (i < w.length) {
        if (i > from) {
          const b = boundary(w, i, from, verb, dictates);
          if (b) {
            close(i, "words");
            from = i + b.skip;
            joiner = b.joiner;
            i = from;
            verb = joiner === "correction" ? null : w[b.next].key;
            dictates = verb ? MESSAGES.has(verb) : false;
            continue;
          }
        }
        const k = w[i].key;
        if (!dictates) {
          if (DICTATION.has(k)) dictates = true;
          else if (k === "that" && verb && MESSAGES.has(verb)) dictates = true;
          else if (k === "to" && (verb === "remind" || verb === "note"))
            dictates = true;
          else if (i > from && /["“:]/.test(w[i].gap)) dictates = true;
        }
        i++;
      }

      const last = w.length - 1;
      const ends =
        paused &&
        !dictates &&
        !!verb &&
        PAUSE_ENDS.has(verb) &&
        OpenTalk.pauseAfter(w[last].key) < 1 &&
        (last > from || BARE.has(w[last].key));
      close(w.length, ends ? "pause" : null);
      return out;
    }

    function early(clause) {
      return (
        !!clause &&
        clause.closed &&
        !!clause.verb &&
        !clause.corrects &&
        OpenTalk.kind(clause.text) === "request" &&
        !(clause.dictates && clause.closer === "pause")
      );
    }

    function waits(step, verdict) {
      if (verdict && verdict !== "allow") return true;
      if (!step) return false;
      if (step.type === "key" && Array.isArray(step.keys)) {
        return step.keys.some((k) =>
          ["return", "enter", "delete", "forwarddelete"].includes(k),
        );
      }
      if (step.type === "type") {
        return /\r|\n/.test(String(step.text || ""));
      }
      return false;
    }

    /**
     * Separate independent tasks in one request that can run side-by-side simultaneously.
     * Returns array of group strings (len >= 2), or null if the request is a single task.
     */
    function tasks(text) {
      const s = String(text || "");
      const groups = taskGroups(s, true);
      if (groups.length <= 1) return null;
      return groups.map((g) => g.text);
    }

    /**
     * Structured parallel lane groups with full clause objects for UI rendering & execution.
     */
    function taskGroups(text, paused = true) {
      const s = String(text || "");
      const cs = split(s, paused);
      if (!cs.length) return [];
      const canParallel =
        cs.length > 1 && cs.every((c) => c.verb !== null && !c.corrects);
      if (!canParallel) {
        return [{ lane: 0, text: s.trim(), clauses: cs, parallel: false }];
      }
      const groups = [[cs[0]]];
      for (let i = 1; i < cs.length; i++) {
        const c = cs[i];
        const prevGroup = groups[groups.length - 1];
        const before = prevGroup[prevGroup.length - 1];
        const words = c.key.split(" ").filter(Boolean);
        const hasPointer = words.some((w) => POINTERS.has(w));
        const separate =
          c.joiner === "also" && !hasPointer && !SETUP.has(before.verb || "");
        if (separate) groups.push([c]);
        else prevGroup.push(c);
      }
      return groups.map((g, idx) => {
        const first = g[0];
        const last = g[g.length - 1];
        return {
          lane: idx,
          text: s.slice(first.at, last.at + last.text.length),
          clauses: g,
          parallel: groups.length > 1,
        };
      });
    }

    function same(a, b) {
      const ka = clauseKey(a);
      return !!ka && ka === clauseKey(b);
    }

    function rest(text, clause) {
      const s = String(text || "");
      return s.slice(Math.min(clause.at, s.length)).trim();
    }

    /**
     * Reconcile parts started during Instant Mode against the final transcript.
     */
    function ending(started, said) {
      const e = {
        halt: false,
        drop: [],
        redirect: null,
        rest: null,
        kept: [],
        mismatch: [],
      };
      const running = started
        .map((p, i) => (!p.ended ? i : -1))
        .filter((i) => i >= 0);
      const k = OpenTalk.kind(said);
      if (k === "stop") {
        e.halt = true;
        return e;
      }
      if (k === "ignore" || k === "off") {
        e.drop = running;
        return e;
      }
      const final = split(said, true);
      if (final.length && OpenTalk.kind(final[final.length - 1].text) === "stop") {
        e.halt = true;
        return e;
      }
      let next = 0;
      const unmatched = [];
      const matchedAt = new Map();
      for (let f = 0; f < final.length; f++) {
        const c = final[f];
        let hit = -1;
        for (let idx = next; idx < started.length; idx++) {
          if (
            started[idx].key === c.key ||
            (started[idx].ended && !c.corrects && near(started[idx].key, c.text))
          ) {
            hit = idx;
            break;
          }
        }
        if (hit >= 0) {
          e.kept.push(hit);
          matchedAt.set(hit, f);
          next = hit + 1;
        } else {
          unmatched.push(f);
        }
      }
      const missed = started
        .map((_, i) => i)
        .filter((i) => !e.kept.includes(i));
      const wrong = missed.filter((i) => !started[i].ended);
      e.mismatch = missed.filter((i) => started[i].ended);
      if (!unmatched.length) {
        e.drop = wrong;
        return e;
      }
      const first = unmatched[0];
      const before = e.kept.filter(
        (i) => !started[i].ended && (matchedAt.get(i) ?? 0) < first,
      );
      e.redirect =
        wrong.length > 0
          ? wrong[0]
          : final[first].corrects && before.length > 0
            ? before[before.length - 1]
            : null;
      e.drop = wrong.slice(1);
      const isTail =
        unmatched.length === final.length - first &&
        unmatched.every((v, idx) => v === first + idx);
      e.rest = isTail
        ? rest(said, final[first])
        : unmatched.map((i) => final[i].text).join(", then ");
      return e;
    }

    /**
     * Tracks partial transcripts in Instant Mode and yields closed, stable clauses in order.
     */
    class Tracker {
      constructor() {
        this.started = [];
        this.held = false;
        this.last = [];
      }

      feed(text, paused = false) {
        const all = split(text, paused);
        const closed = all.filter((c) => c.closed);
        const keys = closed.map((c) => c.key);
        const prev = this.last;
        this.last = keys;

        if (all.some((c) => c.corrects)) this.held = true;
        const startsWithStarted =
          keys.length >= this.started.length &&
          this.started.every((k, i) => keys[i] === k);
        if (!startsWithStarted) this.held = true;
        if (this.held) return [];

        const ready = [];
        for (let n = this.started.length; n < closed.length; n++) {
          const c = closed[n];
          const stable =
            c.closer === "pause" || (prev.length > n && prev[n] === c.key);
          if (!stable || !early(c)) break;
          ready.push(c);
        }
        return ready;
      }

      start(clause) {
        this.started.push(clause.key);
      }
    }

    return {
      split,
      clauseKey,
      near,
      early,
      waits,
      tasks,
      taskGroups,
      same,
      rest,
      ending,
      Tracker,
    };
  },
);

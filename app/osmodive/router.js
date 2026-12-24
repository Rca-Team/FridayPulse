(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./sites"), require("./opentalk"));
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.Router = factory(root.OsmoDive.Sites, root.OsmoDive.OpenTalk);
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function (Sites, OpenTalk) {
    "use strict";

    const DIGITS = {
      zero: "0",
      one: "1",
      two: "2",
      three: "3",
      four: "4",
      five: "5",
      six: "6",
      seven: "7",
      eight: "8",
      nine: "9",
      ten: "10",
    };

    const KEY_ALIASES = {
      command: "ctrl",
      cmd: "ctrl",
      control: "ctrl",
      ctrl: "ctrl",
      option: "alt",
      alt: "alt",
      shift: "shift",
      return: "enter",
      enter: "enter",
      esc: "escape",
      escape: "escape",
      space: "space",
      spacebar: "space",
      tab: "tab",
      backspace: "backspace",
      delete: "delete",
      forwarddelete: "forwarddelete",
      "page down": "pagedown",
      pagedown: "pagedown",
      "page up": "pageup",
      pageup: "pageup",
      home: "home",
      end: "end",
      up: "up",
      down: "down",
      left: "left",
      right: "right",
    };

    const FIXED = {
      "next tab": ["ctrl", "tab"],
      "previous tab": ["ctrl", "shift", "tab"],
      "new tab": ["ctrl", "t"],
      "new window": ["ctrl", "n"],
      "zoom in": ["ctrl", "="],
      "zoom out": ["ctrl", "-"],
      copy: ["ctrl", "c"],
      paste: ["ctrl", "v"],
      undo: ["ctrl", "z"],
      redo: ["ctrl", "shift", "z"],
      "select all": ["ctrl", "a"],
      save: ["ctrl", "s"],
      "page down": ["pagedown"],
      "page up": ["pageup"],
    };

    const SHORTCUTS = [
      { re: "(?:open )?(?:a )?new tab", keys: ["ctrl", "t"] },
      { re: "(?:open )?(?:a )?new window", keys: ["ctrl", "n"] },
      {
        re: "close (?:the |this |that |my )?(?:current )?tab",
        keys: ["ctrl", "w"],
      },
      {
        re: "(?:reopen|re-open|bring back) (?:the )?(?:last )?closed tab|reopen (?:the )?last tab",
        keys: ["ctrl", "shift", "t"],
      },
      { re: "(?:go to |switch to )?(?:the )?next tab", keys: ["ctrl", "tab"] },
      {
        re: "(?:go to |switch to )?(?:the )?previous tab",
        keys: ["ctrl", "shift", "tab"],
      },
    ];

    const BUILT_IN = [
      {
        say: ["Stop", "cancel", "never mind"],
        does: "stops every running request",
      },
      {
        say: ["Open Chrome", "open the Notes app"],
        does: "opens or switches to an installed app",
      },
      {
        say: [
          "Open a new tab in Chrome",
          "new window in Edge",
          "close the tab in Chrome",
        ],
        does: "brings that app to the front, then presses the shortcut",
      },
      {
        say: [
          "New tab",
          "new window",
          "close this tab",
          "reopen the closed tab",
          "next tab",
          "previous tab",
        ],
        does: "presses the shortcut in the app in front",
      },
      {
        say: [
          "Copy",
          "paste",
          "undo",
          "redo",
          "select all",
          "zoom in",
          "zoom out",
          "page down",
          "page up",
        ],
        does: "presses the shortcut in the app in front",
      },
      {
        say: ["Ctrl W", "Ctrl-Shift-T", "press escape", "press ctrl s"],
        does: "presses those keys",
      },
      {
        say: ["Scroll down", "scroll up a little", "scroll down a lot"],
        does: "scrolls the page",
      },
      {
        say: ["Again", "a little more"],
        does: "repeats the last scroll, within 15 seconds",
      },
      {
        say: ["Keep scrolling", "scroll down slowly", "keep scrolling up"],
        does: "scrolls slowly until you say stop",
      },
      {
        say: ["Scroll to the bottom", "scroll to the top"],
        does: "goes to the end or the start of the page",
      },
      {
        say: [
          "Search YouTube for jazz",
          "search Coldplay on Spotify",
          "google weather",
          "open wikipedia",
        ],
        does: "opens the site or its search directly with no AI call",
      },
      {
        say: ["Type hello world"],
        does: "types the words where the cursor is",
      },
      {
        say: ["Click", "double click", "right click"],
        does: "clicks where the pointer is",
      },
      {
        say: ["Click Save", "press Send", "choose Settings"],
        does: "clicks the control with that name when only one matches",
      },
    ];

    function clean(raw) {
      let s = String(raw || "")
        .trim()
        .replace(/’/g, "'");
      while (s.length && ".!?,".includes(s[s.length - 1])) {
        s = s.slice(0, -1);
      }
      s = s.replace(/^(?:(?:please|hey|okay|ok|can you|could you|now)[, ]+)+/i, "");
      s = s.replace(/,? please$/i, "");
      return s.trim();
    }

    function tasky(s) {
      return /\b(and|then|in|into|on|onto|to|with|for|from|at|about|after|before|until|so|that|which|if)\b|[,;:!?]/i.test(
        String(s || ""),
      );
    }

    function unhyphen(s) {
      return String(s || "").replace(/(?<=[a-z0-9])-(?=[a-z0-9])/gi, " ");
    }

    function parseKeys(raw) {
      const tokens = unhyphen(String(raw || "").toLowerCase().trim())
        .replace(/\+/g, " ")
        .split(/\s+/)
        .filter(Boolean);
      if (!tokens.length) return null;
      const out = [];
      for (let i = 0; i < tokens.length; i++) {
        if (i + 1 < tokens.length) {
          const pair = `${tokens[i]} ${tokens[i + 1]}`;
          if (KEY_ALIASES[pair]) {
            out.push(KEY_ALIASES[pair]);
            i++;
            continue;
          }
        }
        const t = tokens[i];
        if (KEY_ALIASES[t]) {
          out.push(KEY_ALIASES[t]);
        } else if (/^[a-z0-9=\-[\];',./`\\]$/.test(t) || /^f([1-9]|1[0-9]|2[0-4])$/.test(t)) {
          out.push(t);
        } else {
          return null;
        }
      }
      return out.length ? out : null;
    }

    function chord(low) {
      if (!/^(cmd|command|control|ctrl|option|alt|shift)\b/.test(low)) {
        return null;
      }
      const keys = parseKeys(low);
      return keys && keys.length >= 2 ? keys : null;
    }

    function shortcut(text, low) {
      for (const sc of SHORTCUTS) {
        if (new RegExp(`^(${sc.re})$`).test(low)) {
          return [{ type: "key", keys: sc.keys }];
        }
        const m = new RegExp(`^(${sc.re}) (?:in|on) `).exec(low);
        if (!m) continue;
        const app = text
          .slice(m[0].length)
          .replace(/^(the|my) /i, "")
          .replace(/ (app|application|browser)$/i, "")
          .trim();
        if (!app || app.split(/\s+/).length > 4 || tasky(app)) return null;
        return [
          { type: "open", app },
          { type: "key", keys: sc.keys },
        ];
      }
      return null;
    }

    function unquote(s) {
      const t = String(s || "").trim();
      if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
        try {
          return JSON.parse(t);
        } catch {
          return t.slice(1, -1);
        }
      }
      return null;
    }

    function key(s) {
      return OpenTalk.key(s)
        .split(" ")
        .filter(Boolean)
        .map((w) => DIGITS[w] || w)
        .join(" ");
    }

    /**
     * Only a single exact match clicks locally. Two or more matches go to the AI.
     */
    function findTarget(spoken, targets) {
      if (!Array.isArray(targets) || !targets.length) return -1;
      const full = key(spoken);
      const noArticle = full.replace(/^the /, "");
      const bare = noArticle.replace(
        / (button|link|tab|checkbox|box|icon|menu|field)$/,
        "",
      );
      for (const wanted of [full, noArticle, bare]) {
        if (!wanted) continue;
        const hits = [];
        for (let i = 0; i < targets.length; i++) {
          if (key(targets[i].label) === wanted) hits.push(i);
        }
        if (hits.length === 1) return hits[0];
        if (hits.length > 1) return -1;
      }
      return -1;
    }

    function formatStep(step) {
      if (!step) return "";
      switch (step.type) {
        case "open":
          return `open ${step.app}`;
        case "web":
          return step.query
            ? `web ${step.site} "${step.query}"`
            : `web ${step.site}`;
        case "key":
          return `key ${step.keys.join("+")}`;
        case "scroll":
          return `scroll ${step.lines >= 0 ? "down" : "up"} ${Math.abs(step.lines)}`;
        case "glide":
          return `scroll ${step.down ? "down" : "up"} ${step.toEnd ? "end" : "slowly"}`;
        case "type":
          return `type "${step.text}"`;
        case "click":
          return `click "${step.label}"`;
        case "click_pointer":
          return step.right
            ? "right click"
            : step.count === 2
              ? "double click"
              : "click";
        case "notifications":
          return "notifications";
        default:
          return step.type;
      }
    }

    class DiveRouter {
      constructor() {
        this.lastScroll = null;
      }

      match(raw, now = Date.now() / 1000) {
        const text = clean(raw);
        const low = text.toLowerCase();
        if (!text) return null;

        if (
          [
            "stop",
            "cancel",
            "stop it",
            "never mind",
            "nevermind",
            "ruko",
          ].includes(low)
        ) {
          return { kind: "stop", steps: [] };
        }

        const rest = (verb) =>
          low.startsWith(verb + " ") ? text.slice(verb.length + 1).trim() : null;

        if (this.lastScroll && now - this.lastScroll.at < 15) {
          const half = ["a little more", "a bit more", "little more"].includes(
            low,
          );
          if (half || ["again", "more", "scroll more"].includes(low)) {
            const lines =
              half && Math.abs(this.lastScroll.lines) > 1
                ? Math.trunc(this.lastScroll.lines / 2)
                : this.lastScroll.lines;
            this.lastScroll = { at: now, lines };
            return { kind: "steps", steps: [{ type: "scroll", lines }] };
          }
        }

        const gliding = [
          "keep scrolling",
          "start scrolling",
          "scroll slowly",
          "scroll down slowly",
          "slowly scroll down",
          "auto scroll",
          "autoscroll",
          "scroll continuously",
          "keep scrolling down",
          "start scrolling down",
          "scroll through this",
          "scroll through the page",
          "scroll through this page",
          "continue scrolling",
        ];
        if (
          gliding.includes(low) ||
          (low === "keep going" &&
            this.lastScroll &&
            now - this.lastScroll.at < 15)
        ) {
          return {
            kind: "steps",
            steps: [{ type: "glide", down: true, toEnd: false }],
          };
        }
        if (
          [
            "keep scrolling up",
            "start scrolling up",
            "scroll up slowly",
          ].includes(low)
        ) {
          return {
            kind: "steps",
            steps: [{ type: "glide", down: false, toEnd: false }],
          };
        }
        if (
          /^(scroll|go) (all the way )?(down )?to the (very )?(bottom|end)( of (the|this) page)?$|^scroll all the way down$/.test(
            low,
          )
        ) {
          return {
            kind: "steps",
            steps: [{ type: "glide", down: true, toEnd: true }],
          };
        }
        if (
          /^(scroll|go) (all the way )?(back )?(up )?to the (very )?top( of (the|this) page)?$|^scroll all the way up$/.test(
            low,
          )
        ) {
          return {
            kind: "steps",
            steps: [{ type: "glide", down: false, toEnd: true }],
          };
        }
        if (
          /^(open|show)( me)?( the| my)? notifications?( cent(er|re))?$/.test(
            low,
          )
        ) {
          return { kind: "steps", steps: [{ type: "notifications" }] };
        }

        const scrollWhat = rest("scroll")?.toLowerCase();
        if (scrollWhat) {
          const words = scrollWhat.split(/\s+/).filter(Boolean);
          const amounts = {
            "": 12,
            more: 12,
            "a little": 4,
            "a bit": 4,
            "a little bit": 4,
            "a lot": 40,
          };
          const way = words[0];
          const amtKey = words.slice(1).join(" ");
          if (
            (way === "up" || way === "down") &&
            Object.hasOwn(amounts, amtKey)
          ) {
            const lines = way === "down" ? amounts[amtKey] : -amounts[amtKey];
            this.lastScroll = { at: now, lines };
            return { kind: "steps", steps: [{ type: "scroll", lines }] };
          }
          return null;
        }

        this.lastScroll = null;

        if (Object.hasOwn(FIXED, low)) {
          return { kind: "steps", steps: [{ type: "key", keys: FIXED[low] }] };
        }
        const sc = shortcut(text, low);
        if (sc) return { kind: "steps", steps: sc };

        const ch = chord(low);
        if (ch) return { kind: "steps", steps: [{ type: "key", keys: ch }] };

        const pressWhat = rest("press")?.toLowerCase();
        if (pressWhat) {
          const keys = parseKeys(pressWhat.replace(/^the /, ""));
          if (keys) return { kind: "steps", steps: [{ type: "key", keys }] };
        }

        const web = Sites.match(text);
        if (web) return { kind: "steps", steps: [web] };

        const openName = rest("open");
        if (openName) {
          const app = openName
            .replace(/^(the|my) /i, "")
            .replace(/ (app|application)$/i, "")
            .trim();
          if (
            app &&
            app.split(/\s+/).length <= 4 &&
            !tasky(app) &&
            ![
              "it",
              "this",
              "tab",
              "window",
              "new tab",
              "a new tab",
            ].includes(app.toLowerCase())
          ) {
            return { kind: "steps", steps: [{ type: "open", app }] };
          }
        }

        // Hinglish app open: "notepad kholo"
        const kholoMatch = /^(.+?) (?:kholo|khol do|खोलो)$/i.exec(text);
        if (kholoMatch) {
          const app = kholoMatch[1].trim();
          if (app && app.split(/\s+/).length <= 4 && !tasky(app)) {
            return { kind: "steps", steps: [{ type: "open", app }] };
          }
        }

        const typeBody = rest("type");
        if (typeBody) {
          const q = unquote(typeBody);
          if (q !== null) {
            return { kind: "steps", steps: [{ type: "type", text: q }] };
          }
          const startsArticle = /^(a|an|the|my|some|this|that)\b/i.test(
            typeBody,
          );
          if (!startsArticle && !tasky(typeBody)) {
            return {
              kind: "steps",
              steps: [{ type: "type", text: typeBody }],
            };
          }
          return null;
        }

        if (
          [
            "click",
            "click here",
            "click it",
            "click that",
            "click this",
            "click on this",
            "click on that",
            "click there",
          ].includes(low)
        ) {
          return {
            kind: "clickPointer",
            steps: [{ type: "click_pointer", count: 1, right: false }],
          };
        }
        if (["double click", "double-click"].includes(low)) {
          return {
            kind: "clickPointer",
            steps: [{ type: "click_pointer", count: 2, right: false }],
          };
        }
        if (["right click", "right-click"].includes(low)) {
          return {
            kind: "clickPointer",
            steps: [{ type: "click_pointer", count: 1, right: true }],
          };
        }

        for (const verb of [
          "click on",
          "click",
          "tap",
          "press",
          "hit",
          "choose",
          "select",
        ]) {
          const label = rest(verb);
          if (label) {
            return {
              kind: "clickLabel",
              label,
              steps: [{ type: "click", label }],
            };
          }
        }
        return null;
      }
    }

    return {
      DiveRouter,
      BUILT_IN,
      clean,
      key,
      parseKeys,
      findTarget,
      formatStep,
    };
  },
);

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./opentalk"), require("./router"));
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.Live = factory(root.OsmoDive.OpenTalk, root.OsmoDive.Router);
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function (OpenTalk, Router) {
    "use strict";

    const OPENS = new Set(["open", "launch", "kholo"]);
    const JOINS = new Set(["and", "then", "also", "aur", "phir"]);
    const ARTICLES = new Set(["the", "my", "a", "an"]);
    const VERBS = new Set([
      "play",
      "search",
      "find",
      "look",
      "click",
      "type",
      "make",
      "create",
      "show",
      "tell",
      "write",
      "send",
      "open",
      "work",
      "go",
      "start",
      "check",
    ]);

    /**
     * Detects safe leading "open <app>" leads that can start while the user is still speaking/typing.
     * Ported from OsmoDive's Live.swift.
     */
    function opens(text) {
      const joined = Router.clean(text).replace(/[,.;!?]+(\s|$)/g, " and ");
      const words = OpenTalk.key(joined).split(" ").filter(Boolean);
      const plain = words.map((w) => OpenTalk.fold(w));
      const leads = [];
      let i = 0;

      while (i < words.length) {
        while (i < words.length && JOINS.has(plain[i])) i++;
        if (i < words.length && OPENS.has(plain[i])) {
          i++;
        } else {
          return leads;
        }
        if (i < words.length && words[i] === "up") i++;
        if (i < words.length && ARTICLES.has(plain[i])) i++;
        const from = i;
        while (
          i < words.length &&
          !JOINS.has(plain[i]) &&
          (i === from || !VERBS.has(words[i]))
        ) {
          i++;
        }
        const name = words.slice(from, i);
        if (name[name.length - 1] === "app") name.pop();
        if (!name.length || name.length > 4) return leads;
        leads.push({
          name: name.join(" "),
          closed: i < words.length,
        });
      }
      return leads;
    }

    return { opens };
  },
);

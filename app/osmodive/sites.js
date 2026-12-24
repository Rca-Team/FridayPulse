(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.OsmoDive = root.OsmoDive || {};
    root.OsmoDive.Sites = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const TABLE = {
    google: {
      home: "https://www.google.com/",
      search: "https://www.google.com/search?q=",
    },
    youtube: {
      home: "https://www.youtube.com/",
      search: "https://www.youtube.com/results?search_query=",
    },
    instagram: {
      home: "https://www.instagram.com/",
      search: "https://www.instagram.com/explore/search/keyword/?q=",
    },
    wikipedia: {
      home: "https://en.wikipedia.org/",
      search: "https://en.wikipedia.org/w/index.php?search=",
    },
    reddit: {
      home: "https://www.reddit.com/",
      search: "https://www.reddit.com/search/?q=",
    },
    github: {
      home: "https://github.com/",
      search: "https://github.com/search?q=",
    },
    amazon: {
      home: "https://www.amazon.com/",
      search: "https://www.amazon.com/s?k=",
    },
    linkedin: {
      home: "https://www.linkedin.com/",
      search: "https://www.linkedin.com/search/results/all/?keywords=",
    },
    x: {
      home: "https://x.com/",
      search: "https://x.com/search?q=",
    },
    tiktok: {
      home: "https://www.tiktok.com/",
      search: "https://www.tiktok.com/search?q=",
    },
    facebook: {
      home: "https://www.facebook.com/",
      search: "https://www.facebook.com/search/top?q=",
    },
    gmail: {
      home: "https://mail.google.com/",
      search: "https://mail.google.com/mail/u/0/#search/",
    },
    spotify: {
      home: "spotify:home",
      search: "spotify:search:",
    },
    maps: {
      home: "https://www.google.com/maps",
      search: "https://www.google.com/maps/search/",
    },
  };

  const ALIAS = {
    twitter: "x",
    "google maps": "maps",
    "you tube": "youtube",
    yt: "youtube",
    insta: "instagram",
    "git hub": "github",
    "linked in": "linkedin",
    web: "google",
    "the web": "google",
    internet: "google",
    "the internet": "google",
    online: "google",
  };

  const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

  function name(raw) {
    const s = String(raw || "")
      .toLowerCase()
      .trim()
      .replace(/ dot /g, ".");
    if (!s) return null;
    const known = ALIAS[s] || s;
    if (Object.hasOwn(TABLE, known)) return known;
    const bare = known.startsWith("www.") ? known.slice(4) : known;
    if (bare.endsWith(".com")) {
      const stem = bare.slice(0, -4);
      if (Object.hasOwn(TABLE, stem)) return stem;
    }
    return DOMAIN_RE.test(known) ? known : null;
  }

  function url(site, query = "") {
    const resolved = name(site);
    if (!resolved) return null;
    const entry = TABLE[resolved];
    if (!entry) return query ? null : `https://${resolved}/`;
    if (!query) return entry.home;
    return entry.search + encodeURIComponent(query);
  }

  function match(text) {
    const clean = String(text || "").trim();
    if (!clean) return null;

    function groups(pattern) {
      const re = new RegExp("^" + pattern + "$", "i");
      const m = re.exec(clean);
      return m ? m.slice(1).map((g) => (g || "").trim()) : null;
    }

    function step(rawSite, query) {
      const site = name(rawSite);
      if (!site) return null;
      const isLong =
        /\b(then|and (click|open|play|send|type|scroll|go|find|select|press|show|tell|read|like|follow|message))\b/i.test(
          query,
        );
      if (isLong || !url(site, query)) return null;
      return { type: "web", site, query };
    }

    let g;
    if ((g = groups("(?:search|find|look up) (?:on |in )?(.+?) for (.+)"))) {
      return step(g[0], g[1]);
    }
    if ((g = groups("(?:search|find|look up) (?:for )?(.+) (?:on|in) (.+?)"))) {
      return step(g[1], g[0]);
    }
    if (
      (g = groups(
        "(?:open|open up|launch|go to) (.+?)(?:,? and|,? then|, and then| and then|,) (?:search|look up|find)(?: for)? (.+)",
      ))
    ) {
      return step(g[0], g[1]);
    }
    if ((g = groups("(?:search|go to|visit|open|open up|launch) (?:on |in )?(.+)"))) {
      return step(g[0], "");
    }
    if ((g = groups("google (.+)")) && !name(clean)) {
      return step("google", g[0]);
    }
    // Hinglish direct search: "youtube par jazz search karo"
    if (
      (g = groups(
        "(.+?) (?:par|pe) (.+?) (?:search|dhoondo|dhundo)(?: karo| kar do)?",
      ))
    ) {
      return step(g[0], g[1]);
    }
    return null;
  }

  return { TABLE, ALIAS, name, url, match };
});

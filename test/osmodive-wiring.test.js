"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const Module = require("node:module");
const { setTimeout: delay } = require("node:timers/promises");

const APP = join(__dirname, "../app");

function el(id) {
  const listeners = new Map();
  const node = {
    id,
    hidden: false,
    checked: false,
    disabled: false,
    value: "",
    textContent: "",
    className: "",
    innerHTML: "",
    dataset: {},
    style: {},
    children: [],
    parentElement: { hidden: false },
    classList: {
      add() {},
      remove() {},
      toggle() {},
    },
    append(child) {
      node.children.push(child);
    },
    prepend(child) {
      node.children.unshift(child);
    },
    replaceChildren(...next) {
      node.children = next;
    },
    insertBefore(child, before) {
      const i = node.children.indexOf(before);
      if (i < 0) node.children.push(child);
      else node.children.splice(i, 0, child);
    },
    remove() {},
    setAttribute() {},
    removeAttribute() {},
    focus() {},
    click() {
      if (typeof node.onclick === "function") return node.onclick();
      const fns = listeners.get("click") || [];
      return Promise.all(fns.map((fn) => fn({ preventDefault() {} })));
    },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    dispatch(type, event = {}) {
      const list = listeners.get(type) || [];
      return Promise.all(list.map((fn) => fn(event)));
    },
    querySelector() {
      return null;
    },
  };
  return node;
}

function loadView({ send, confirm } = {}) {
  const ids = new Map();
  const get = (id) => {
    if (!ids.has(id)) ids.set(id, el(id));
    return ids.get(id);
  };
  get("diveParallel").checked = true;
  get("diveAsks").checked = true;
  get("mode").value = "local";
  get("jobKind").value = "research";

  const document = {
    hidden: false,
    getElementById: (id) => get(id),
    querySelectorAll: () => [],
    querySelector: (q) => {
      if (q === "dialog") {
        return { open: false, showModal() {}, close() {} };
      }
      if (q === "form") return get("form");
      return null;
    },
    createElement: (tag) => el(tag),
    addEventListener() {},
  };

  const dispatched = [];
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Date,
    Promise,
    WeakMap,
    URL,
    performance: { now: () => Date.now() },
    navigator: { clipboard: { writeText: async () => {} } },
    matchMedia: () => ({ matches: true }),
    confirm: confirm || (() => true),
    document,
    microphoneCheck: () => () => {},
    pilot: {
      watch() {},
      transcript() {},
      send:
        send ||
        (async (op, data) => {
          if (op === "send") dispatched.push(data);
          return { kind: "sync" };
        }),
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window.addEventListener = () => {};
  sandbox.window.confirm = sandbox.confirm;
  sandbox.window.matchMedia = sandbox.matchMedia;
  sandbox.window.OsmoDive = {};

  const load = (file) => {
    vm.runInNewContext(readFileSync(join(APP, file), "utf8"), sandbox, {
      filename: file,
    });
  };
  for (const file of [
    "osmodive/opentalk.js",
    "osmodive/sites.js",
    "osmodive/safety.js",
    "osmodive/router.js",
    "osmodive/live.js",
    "osmodive/clauses.js",
    "osmodive/task-queue.js",
    "friday-view.js",
  ])
    load(file);

  return {
    get,
    dispatched,
    async type(text) {
      get("diveInput").value = text;
      await get("diveInput").dispatch("input");
    },
    async apply() {
      await get("diveApply").click();
    },
  };
}

function racySend(dispatched, { holdMs = 40 } = {}) {
  let generation = 0;
  let active = false;
  return async (op, data) => {
    if (op === "state") return { kind: "sync" };
    if (op === "stop") return { kind: "stop" };
    if (op !== "send") return { kind: "sync" };
    if (active) return "Stop the current task first.";
    const id = ++generation;
    await delay(holdMs);
    if (id !== generation) return;
    active = true;
    dispatched.push(data);
    await delay(holdMs);
    active = false;
    return { kind: "sync" };
  };
}

describe("OsmoDive composer wiring", () => {
  it("runs every parallel lane even when send uses a single-task minimize delay", async () => {
    const dispatched = [];
    const view = loadView({ send: racySend(dispatched) });
    await view.type("check email and also open Calculator");
    await view.apply();
    assert.deepEqual(dispatched.sort(), ["check email", "open Calculator"]);
  });

  it("asks before confirm-verdict items when Ask risky is on", async () => {
    const dispatched = [];
    const prompts = [];
    const view = loadView({
      send: async (op, data) => {
        if (op === "send") dispatched.push(data);
        return { kind: "sync" };
      },
      confirm: (reason) => {
        prompts.push(reason);
        return false;
      },
    });
    view.get("diveAsks").checked = true;
    await view.type("send the email to Bob");
    await view.apply();
    assert.equal(prompts.length, 1);
    assert.match(prompts[0], /send, delete, pay, or modify/i);
    assert.deepEqual(dispatched, []);
  });

  it("runs confirm-verdict items after the user accepts the prompt", async () => {
    const dispatched = [];
    const view = loadView({
      send: async (op, data) => {
        if (op === "send") dispatched.push(data);
        return { kind: "sync" };
      },
      confirm: () => true,
    });
    view.get("diveAsks").checked = true;
    await view.type("send the email to Bob");
    await view.apply();
    assert.deepEqual(dispatched, ["send the email to Bob"]);
  });

  it("does not prompt for confirm-verdict items when Ask risky is off", async () => {
    const dispatched = [];
    let asked = 0;
    const view = loadView({
      send: async (op, data) => {
        if (op === "send") dispatched.push(data);
        return { kind: "sync" };
      },
      confirm: () => {
        asked++;
        return true;
      },
    });
    view.get("diveAsks").checked = false;
    await view.type("send the email to Bob");
    await view.get("diveAsks").dispatch("change");
    await view.apply();
    assert.equal(asked, 0);
    assert.deepEqual(dispatched, ["send the email to Bob"]);
  });

  it("dispatches Instant clauses and Apply skips those already started", async () => {
    const dispatched = [];
    const view = loadView({
      send: async (op, data) => {
        if (op === "send") dispatched.push(data);
        return { kind: "sync" };
      },
    });
    view.get("diveInstant").checked = true;
    await view.type("open Chrome, then open Calculator");
    await view.type("open Chrome, then open Calculator");
    await delay(20);
    assert.deepEqual(dispatched, ["open Chrome"]);
    await view.apply();
    assert.deepEqual(dispatched, ["open Chrome", "open Calculator"]);
  });
});

function loadFriday(t, adapter) {
  const ipcMain = new EventEmitter();
  const handlers = new Map();
  ipcMain.handle = (channel, fn) => handlers.set(channel, fn);
  const windows = [];
  class BrowserWindow extends EventEmitter {
    constructor() {
      super();
      this.webContents = new EventEmitter();
      this.webContents.send = () => {};
      this.webContents.setWindowOpenHandler = () => {};
      this.destroyed = false;
      windows.push(this);
    }
    removeMenu() {}
    loadFile() {}
    minimize() {}
    restore() {}
    show() {}
    focus() {}
    hide() {}
    showInactive() {}
    isDestroyed() {
      return this.destroyed;
    }
    isFocused() {
      return true;
    }
    getSize() {
      return [340, 84];
    }
    setPosition() {}
    setIgnoreMouseEvents() {}
    setContentProtection() {}
  }
  const electron = {
    BrowserWindow,
    ipcMain,
    app: {
      getPath: () => "/tmp",
      on() {},
      quit() {},
    },
    shell: { openExternal: async () => {} },
    nativeTheme: { themeSource: "system" },
    screen: {
      getPrimaryDisplay: () => ({
        workArea: { x: 0, y: 0, width: 1280, height: 800 },
      }),
    },
  };
  const load = Module._load;
  Module._load = function (name, ...rest) {
    return name === "electron" ? electron : load.call(this, name, ...rest);
  };
  t.after(() => {
    Module._load = load;
    delete require.cache[require.resolve("../app/friday")];
  });
  delete require.cache[require.resolve("../app/friday")];
  const friday = require("../app/friday");
  friday.start(adapter);
  const handle = handlers.get("friday:action");
  const sender = windows[0].webContents;
  sender.mainFrame = sender;
  return (op, data) =>
    handle({ sender, senderFrame: sender }, op, data);
}

describe("Friday send gate", () => {
  it("does not drop the first command when a second send arrives during the minimize delay", async (t) => {
    const dispatched = [];
    let active = false;
    const adapter = {
      state: () => ({ active, update: {} }),
      queueFollowUp: () => false,
      directOpen: () => false,
      dispatch: async (_op, text) => {
        dispatched.push(text);
        active = true;
        await delay(30);
        active = false;
      },
      stop() {},
    };
    const send = loadFriday(t, adapter);
    const first = send("send", "check email");
    await delay(20);
    const second = await send("send", "open Calculator");
    await first;
    assert.equal(second, "Stop the current task first.");
    assert.deepEqual(dispatched, ["check email"]);
  });
});

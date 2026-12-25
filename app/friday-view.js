const $ = (id) => document.getElementById(id),
  all = (q) => document.querySelectorAll(q);
const icons = {
  tasks: "M4 6l2 2 4-4M4 16l2 2 4-4M13 6h8M13 16h8",
  home: "M3 10 12 3 21 10V21H15V14H9V21H3Z",
  mic: "M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10a7 7 0 0 0 14 0M12 17v4",
  link: "M9 14l6-6M7 10l-2 2a5 5 0 0 0 7 7l2-2M10 7l2-2a5 5 0 0 1 7 7l-2 2",
  clock: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 7v5l4 2",
  float: "M2 5h20v14H2ZM11 11h8v5h-8Z",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  arrow: "M12 20V4M5 11l7-7 7 7",
};
for (const i of all("[data-icon]"))
  i.innerHTML =
    '<svg viewBox="0 0 24 24"><path d="' + icons[i.dataset.icon] + '"/></svg>';
for (let i = 0; i < 5; i++) $("wave").append(document.createElement("b"));
let modeChosen = false;
let current = {},
  heard = "",
  toastTimer,
  lab = false,
  dictating = false;
const stopMicCheck = microphoneCheck(
  $("checkMic"),
  $("micLevel"),
  $("micResult"),
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopMicCheck();
});
window.addEventListener("pagehide", () => stopMicCheck());
const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const springFrames = new WeakMap();
function springIn(el) {
  if (!el) return;
  const prev = springFrames.get(el);
  if (prev) cancelAnimationFrame(prev);
  if (reducedMotion()) {
    el.style.opacity = "";
    el.style.transform = "";
    return;
  }
  let y = 10,
    vy = 0,
    alpha = 0.01,
    last = performance.now();
  const omega = (2 * Math.PI) / 0.34;
  el.style.opacity = String(alpha);
  el.style.transform = `translate3d(0, ${y}px, 0)`;
  const step = (now) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const f = -omega * omega * y - 2 * omega * vy;
    vy += f * dt;
    y += vy * dt;
    alpha = Math.min(1, alpha + dt * 7);
    if (Math.abs(y) < 0.15 && Math.abs(vy) < 1 && alpha >= 0.995) {
      el.style.opacity = "";
      el.style.transform = "";
      springFrames.delete(el);
      return;
    }
    el.style.opacity = alpha.toFixed(3);
    el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
    springFrames.set(el, requestAnimationFrame(step));
  };
  springFrames.set(el, requestAnimationFrame(step));
}
document.addEventListener("pointerdown", (e) => {
  const btn = e.target?.closest?.("button");
  if (!btn || btn.disabled) return;
  btn.classList.add("pressing");
  const clear = () => btn.classList.remove("pressing");
  btn.addEventListener("pointerup", clear, { once: true });
  btn.addEventListener("pointercancel", clear, { once: true });
  btn.addEventListener("pointerleave", clear, { once: true });
});
function tab(id) {
  if (id !== "voice") stopMicCheck();
  for (const s of all("section")) {
    const active = s.id === id;
    const wasHidden = s.hidden;
    s.hidden = !active;
    if (active && wasHidden) springIn(s);
  }
  for (const b of all("nav button")) {
    const selected = b.dataset.tab === id;
    b.classList.toggle("selected", selected);
    if (selected) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
}
function toast(msg) {
  $("toast").hidden = false;
  $("toast").textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 4500);
}
function mode() {
  const live = $("mode").value === "live";
  $("modeInfo").textContent = live
    ? "Say “Hey Friday, open Chrome” for a shortcut. For AI, say “Hey Friday” or “Friday” and wait for Listening. Your provider can receive audio and primary screen images. Charges may apply."
    : "Only the listed commands run. No cloud audio. After 30 seconds of silence, say Hey Friday or Friday again.";
}
function paintUpdate(d) {
  const { phase, version, percent } = d.update || {};
  const button = $("upgrade");
  const labels = {
    checking: "Checking…",
    available: "Install & restart",
    downloading: "Downloading " + percent + "%",
    installing: "Restarting…",
    waiting: "Restart to update",
    manual: "View release ↗",
    retry: "Retry install",
    offline: "Retry check",
  };
  const label = labels[phase] || "Check for updates";
  const downloading = phase === "downloading";
  const box = $("updates");
  box.dataset.phase = phase || "idle";
  button.setAttribute("aria-label", label);
  button.disabled = ["checking", "downloading", "installing"].includes(phase);
  button.classList.toggle("new", !!version && !button.disabled);
  const titles = {
    current: "Up to date",
    offline: "Could not connect",
    retry: "Update failed",
    waiting: "Ready to restart",
    available: "Update available",
    manual: "Manual update",
    checking: "Checking for updates…",
    installing: "Restarting Friday…",
    downloading: "Downloading update",
  };
  const hints = {
    available: "Click to install and restart Friday.",
    current: "Click to check again.",
    waiting: "End your session, then click to restart.",
    downloading:
      "Friday will restart after the download unless a session is active.",
    offline: "Check your connection and click to retry.",
    retry: "Click to retry the installation.",
    manual: "Click to open the release page.",
  };
  $("release").textContent = titles[phase] || label;
  $("updatePercent").textContent = downloading ? percent + "%" : "";
  $("updateBar").hidden = !downloading;
  $("updateBar").value = percent || 0;
  $("updateHint").textContent =
    "Friday " +
    (version || d.version) +
    " · Made by Gaurav" +
    (hints[phase] ? " · " + hints[phase] : "");
  $("daily").checked = d.daily && d.packaged;
  $("daily").disabled = !!d.mandatoryUpdate;
  $("daily").parentElement.hidden = !d.packaged;
  const gate = $("updateGate");
  if (gate) {
    const locked = !!(d.update?.required && version);
    gate.hidden = !locked;
    if (locked) {
      $("updateGateTitle").textContent =
        phase === "installing"
          ? "Restarting Friday…"
          : phase === "retry"
            ? "Update required — retry"
            : "Update required · v" + version;
      $("updateGateText").textContent =
        phase === "downloading"
          ? "Downloading Friday " + version + ". It will install and restart automatically."
          : phase === "installing"
            ? "Installing Friday " + version + " and restarting…"
            : phase === "retry"
              ? "The download was interrupted. Click below to retry and continue using Friday."
              : phase === "manual"
                ? "Friday " + version + " must be installed before continuing."
                : "A mandatory update to Friday " + version + " is ready. Update to continue.";
      $("updateGateBar").hidden = !["downloading", "installing"].includes(phase);
      $("updateGateBar").value = phase === "installing" ? 100 : percent || 0;
      $("updateGatePercent").textContent =
        phase === "downloading"
          ? (percent || 0) + "%"
          : phase === "installing"
            ? "100%"
            : "";
      const gateBtn = $("updateGateAction");
      gateBtn.disabled = ["checking", "downloading", "installing"].includes(phase);
      gateBtn.textContent =
        phase === "downloading"
          ? "Downloading…"
          : phase === "installing"
            ? "Restarting…"
            : phase === "retry"
              ? "Retry update"
              : phase === "manual"
                ? "Get update"
                : "Update & restart";
    }
  }
}
$("upgrade").onclick = () => {
  const version = current?.update?.version;
  return version ? action("install", version) : action("scan");
};
if ($("updateGateAction"))
  $("updateGateAction").onclick = () => {
    const version = current?.update?.version;
    return version ? action("install", version) : action("scan");
  };
$("daily").onchange = () => action("daily", $("daily").checked);
function paint(d) {
  paintUpdate(d);
  if (d.studio) paintTasks(d.studio);
  const plan = d.planProgress;
  $("taskPlan").hidden = !plan;
  if (plan) {
    $("planIndex").textContent =
      (plan.stopped
        ? "Stopped · Confirmed "
        : plan.running
          ? "Step "
          : "Done · ") +
      (plan.stopped ? plan.completed : plan.index) +
      " / " +
      plan.total;
    $("planAction").textContent = plan.title;
    $("planBar").max = plan.total;
    $("planBar").value = plan.completed ?? plan.index - 1;
    $("taskPlan").dataset.phase = plan.stopped
      ? "stopped"
      : plan.running
        ? "working"
        : "complete";
  }
  $("routine").checked = d.review === "never";
  $("routine").disabled = !!d.active;
  $("spaceCard").hidden = !d.spaceSupported;
  $("macBarHint").hidden = d.macBarShortcut === undefined;
  if (d.macBarShortcut !== undefined)
    $("macBarHint").textContent = d.macBarShortcut
      ? "Control + Space (⌃ Space) shows or hides the floating bar. Double Space works separately."
      : "Control + Space is busy. Check Keyboard Shortcuts → Input Sources in macOS, then restart Friday. " +
        (d.shortcut
          ? "Current shortcut · " + d.shortcut
          : "Use Floating bar in the sidebar.");
  $("desktopCard").hidden = d.provider === "minicpm";
  $("pointerCard").hidden = d.smartMouse === undefined;
  for (const id of [
    "spaceShortcuts",
    "shareDesktop",
    "smartMouse",
    "rememberChats",
  ]) {
    $(id).disabled = !!d.active;
    $(id).checked = !!d[id];
  }
  $("rememberChats").disabled = !!d.active || !d.canRemember;
  $("forgetMemory").disabled = !!d.active;
  $("memoryInfo").textContent =
    (d.canRemember ? "" : "Device encryption unavailable. Session only. ") +
    (d.memoryCount || 0) +
    " / 16 entries · Try “What did I ask last?”";
  $("chooseFile").disabled = !!d.active;
  $("forgetFile").disabled = !!d.active;
  $("showFile").disabled = !!d.active;
  $("showFile").hidden = $("forgetFile").hidden = !d.taskFile;
  $("taskFile").textContent =
    d.taskFile ||
    "Saved screenshots and chosen files appear here until you clear them or quit.";
  $("routineInfo").textContent =
    d.review === "never"
      ? "Hands-free is on. Screenshot-only matches still require confirmation. Press Esc to stop."
      : "Friday asks before some actions. Press Esc to stop.";
  $("analyticsCard").hidden = !d.analyticsSupported;
  $("analytics").checked = !!d.analyticsEnabled;
  current = d;
  const names = {
    gemini: "Gemini Live",
    api: "OpenAI Realtime",
    openai: "OpenAI",
    chatgpt: "ChatGPT via Codex",
    google: "Google Gemini",
    routerlive: "Gemini via OpenRouter",
    custom: "Custom endpoint",
    local: "Local commands",
  };
  $("model").textContent = $("provider").textContent =
    names[d.provider] || d.provider;
  $("detail").textContent = d.configured
    ? (d.model || "Default model") +
      " · " +
      (d.direct
        ? "Direct voice available"
        : "Text and screenshots · Local dictation")
    : "No API key required for built-in commands.";
  $("hotkey").textContent = d.shortcut || "Use the sidebar";
  for (const button of all('[data-op="bar"]')) {
    button.setAttribute("aria-pressed", String(!!d.barVisible));
    button.title = d.barVisible ? "Hide floating bar" : "Show floating bar";
  }
  $("review").textContent =
    "Approvals: " +
    ({
      all: "Clicks & keys",
      clicks: "Clicks",
      never: "Never (hands-free)",
      matters: "Sensitive actions",
    }[d.review] || "Settings");
  $("hands").hidden = d.review !== "never";
  // Hey Friday and local dictation use Windows speech; the Freefall test needs
  // the developer's Python environment.
  for (const el of all("[data-windows]")) el.hidden = d.windows === false;
  $("demo").hidden = !d.lab;
  if (typeof d.sound === "boolean") $("sound").checked = d.sound;
  // With a live voice model, Hey Friday should start the AI by default.
  if (
    !modeChosen &&
    d.direct &&
    $("mode").value !== "live" &&
    d.wake === "off"
  ) {
    $("mode").value = "live";
    mode();
  }
  for (const b of all("[data-theme]"))
    b.classList.toggle("selected", d.theme === b.dataset.theme);
  if (d.kind === "lab") lab = true;
  if (d.kind === "dictating") dictating = true;
  if (["stop", "error", "done", "dictated"].includes(d.kind)) {
    lab = false;
    dictating = false;
  }
  const wake = d.wake !== "off",
    listening = d.voice || dictating || d.wake === "awake";
  const occupied = !!(d.active || wake || listening || d.startingMic);
  if (occupied) stopMicCheck();
  $("checkMic").disabled = occupied;
  $("checkMic").title = occupied
    ? "Stop listening and finish the current task first."
    : "";
  $("chatAudioOption").hidden = d.provider !== "chatgpt";
  $("chatAudio").disabled = occupied;
  $("chatAudio").checked = !!d.chatAudio;
  $("chatAudioHint").textContent =
    d.voiceEnabled === false
      ? "Enable Voice in Settings first."
      : d.chatAudio
        ? "Voice requests send audio and screen images to ChatGPT. Friday selects an audio-capable model for the mic."
        : "Direct audio is off. Turning it on sends microphone audio to ChatGPT during voice requests." +
          (d.packagedSpeech
            ? ""
            : " This build has no bundled Whisper. You can still type.");
  $("privacy").textContent = d.startingMic
    ? "Mic starting"
    : d.muted
      ? "Mic muted · Tap Space to unmute"
      : listening
        ? "Mic on · Listening"
        : wake
          ? "Mic on · Hey Friday"
          : "Mic off";
  $("privacy").classList.toggle("on", wake || listening);
  $("state").textContent = d.startingMic
    ? "Starting voice…"
    : d.muted
      ? "Muted"
      : lab
        ? "Testing Freefall"
        : listening
          ? "Listening…"
          : d.active
            ? "Working…"
            : wake
              ? "Say “Hey Friday”"
              : "What can I do for you?";
  // Parking the bar to capture a frame triggers a visibility sync. Keep the
  // live transcript through that repaint, and clear it with the turn.
  if (
    !d.voice ||
    d.muted ||
    [
      "reply",
      "done",
      "missed",
      "paused",
      "stop",
      "error",
      "ended",
      "notice",
    ].includes(d.kind)
  )
    heard = "";
  else if (d.kind === "heard") heard = d.text;
  $("hint").textContent = d.startingMic
    ? "Wait for Listening before speaking."
    : d.muted
      ? "Nothing you say reaches the AI. Tap Space once to unmute."
      : lab
        ? "Scripted offline session"
        : d.voice
          ? "Voice and screen sharing active"
          : dictating
            ? "Speak one English command."
            : d.wake === "awake"
              ? "Try “open calculator” or “scroll down”."
              : wake
                ? d.wake === "armed"
                  ? "Wake to start AI voice and screen sharing."
                  : "Follow up within 30 seconds without repeating Hey Friday."
                : "Type a command or use the microphone.";
  $("wave").classList.toggle("active", !!(listening || d.active || lab));
  const micModel =
    d.provider === "chatgpt" &&
    d.direct &&
    (d.chatAudioModels?.includes(d.model) ? d.model : d.chatAudioModels?.[0]);
  $("mic").title = micModel
    ? "Start voice and share screen with " + micModel
    : d.direct
      ? "Start AI voice and share screen"
      : "Dictate one English command";
  if (micModel && micModel !== d.model)
    $("detail").textContent = "Text: " + d.model + " · Voice: " + micModel;
  for (const b of all("[data-start]"))
    b.textContent = wake ? "Turn off Hey Friday" : "Enable “Hey Friday”";
  $("mode").disabled = wake;
  $("liveReplies").checked = d.liveReplies !== false;
  if (heard) $("hint").textContent = "Heard · " + heard;
  if (d.kind === "heard") return;
  if (d.kind === "dictating" && d.text.startsWith("Say your"))
    $("hint").textContent = d.text;
  if (d.text) {
    const row = document.createElement("div"),
      time = document.createElement("time");
    row.textContent = d.text;
    row.className = d.kind;
    time.textContent = new Date().toLocaleTimeString("en-GB");
    row.append(time);
    $("feed").prepend(row);
    if ($("feed").children.length > 60) $("feed").lastChild.remove();
    $("latest").textContent = d.text + "  ›";
    if (d.kind === "error" || d.text.startsWith("Try open")) toast(d.text);
  }
}
async function action(op, data) {
  if (op !== "state") stopMicCheck();
  try {
    const d = await pilot.send(op, data);
    if (typeof d === "string") {
      toast(d);
      return false;
    }
    if (d) paint(d);
    return true;
  } catch {
    toast("Could not complete that action. Check Settings.");
    return false;
  }
}
pilot.watch(paint);
$("chatAudio").onchange = async () => {
  if (!(await action("chatAudio", $("chatAudio").checked)))
    await action("state");

};
$("routine").onchange = async () => {
  await action("routine", $("routine").checked);
  await action("state");

};
for (const id of ["chooseFile", "showFile", "forgetFile"])
  $(id).onclick = () => action(id);
$("analytics").onchange = async () => {
  const box = $("analytics");
  box.disabled = true;
  try {
    if (!(await action("analytics", box.checked))) await action("state");

  } finally {
    box.checked = !!current.analyticsEnabled;
    box.disabled = false;
  }
};
pilot.transcript((s) => {
  tab("home");
  $("prompt").value = s;
  $("prompt").focus();
});
for (const b of all("[data-tab]")) b.onclick = () => tab(b.dataset.tab);
for (const b of all("[data-op]")) b.onclick = () => action(b.dataset.op);
for (const b of all("[data-theme]"))
  b.onclick = () => action("theme", b.dataset.theme);
for (const b of all("[data-text]"))
  b.onclick = () => {
    $("prompt").value = b.dataset.text;
    $("prompt").focus();
  };
const dialog = document.querySelector("dialog");
for (const b of all("[data-start]"))
  b.onclick = () => {
    if (current.wake !== "off") return action("stop");
    if ($("mode").value === "live" && !current.direct) {
      toast("Select a direct voice model first.");
      tab("models");
      return;
    }
    $("consent").textContent =
      $("mode").value === "live"
        ? "Windows listens locally. Hey Friday or Friday followed by a listed shortcut runs it automatically. Nearby voices can trigger actions. Hey Friday or Friday alone starts sharing microphone audio and the primary display with your AI provider. Usage may cost money."
        : "Your mic stays on locally until Stop. After “Hey Friday” or “Friday”, recognized app and navigation commands run automatically. Nearby voices can trigger actions. Say “go to sleep” for standby.";
    dialog.showModal();
  };
$("cancel").onclick = () => dialog.close();
$("allow").onclick = () => {
  dialog.close();
  tab("home");
  action("wake", $("mode").value);
};
$("mode").onchange = () => {
  modeChosen = true;
  mode();
};
$("sound").onchange = () => action("sound", $("sound").checked);
mode();
$("speak").onchange = () => action("speak", $("speak").checked);
$("forgetMemory").onclick = async () => {
  if (await action("forgetMemory"))
    toast("Conversation memory, routines and preferences cleared.");
};
for (const id of [
  "spaceShortcuts",
  "shareDesktop",
  "smartMouse",
  "rememberChats",
])
  $(id).onchange = async () => {
    if (!(await action(id, $(id).checked))) $(id).checked = !!current[id];
  };
$("liveReplies").onchange = () =>
  action("liveReplies", $("liveReplies").checked);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText("http://localhost:11434/v1");
    toast("Copied http://localhost:11434/v1");
  } catch {
    toast("http://localhost:11434/v1");
  }
};
$("clear").onclick = () => {
  $("feed").replaceChildren();
  $("latest").textContent = "View activity";
};
document.querySelector("form").onsubmit = async (e) => {
  e.preventDefault();
  const v = $("prompt").value;
  if (v.trim() && (await action("send", v)) && $("prompt").value === v)
    $("prompt").value = "";
};
document.onkeydown = (e) => {
  if (e.key === "Escape" && !dialog.open) action("stop");
};
const studioAction = (op, data = {}) => action("studio", { op, ...data });
function jobHint() {
  const reminder = $("jobKind").value === "remind";
  $("jobTopic").placeholder = reminder
    ? "What should I remind you about?"
    : "What should I look up?";
  $("taskHelp").textContent = reminder
    ? "Choose a local time. Keep Friday open for notifications."
    : "Only the topic goes to Wikipedia and Wikidata. Leave the time blank to start now. Keep Friday open for scheduled tasks.";
  $("jobAdd").textContent = reminder
    ? "Set reminder"
    : $("jobAt").value
      ? "Schedule"
      : "Research now";
}
$("jobKind").onchange = $("jobAt").oninput = jobHint;
jobHint();
$("jobAdd").onclick = async () => {
  const when = $("jobAt").value;
  const at = when ? new Date(when).getTime() : undefined;
  if (when && !Number.isFinite(at)) return toast("Choose a valid time.");
  if (
    await studioAction($("jobKind").value, { text: $("jobTopic").value, at })
  ) {
    $("jobAt").value = $("jobTopic").value = "";
    jobHint();
  }
};
for (const [button, op, name, text] of [
  ["savePhrase", "save", "phrase", "steps"],
  ["saveFact", "remember", "factKey", "factText"],
]) {
  $(button).onclick = async () => {
    if (await studioAction(op, { name: $(name).value, text: $(text).value }))
      $(name).value = $(text).value = "";
  };
}
function node(parent, tag, text, style) {
  const el = document.createElement(tag);
  if (style) el.className = style;
  if (text) el.textContent = text;
  parent.append(el);
  return el;
}
function control(parent, title, fn) {
  const btn = node(parent, "button", title);
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      await fn();
    } finally {
      btn.disabled = false;
    }
  };
}
function renderJob(el, j) {
  const { id, status } = j;
  const expanded = el.querySelector("details")?.open;
  el.replaceChildren();
  const line = node(el, "div", "", "workRow");
  node(line, "b", j.text);
  node(
    line,
    "span",
    status === "working" ? "Checking sources · " + j.checked + "/2" : status,
    "jobState",
  );
  node(
    el,
    "small",
    (j.type === "remind" ? "Reminder" : "Research") +
      " · " +
      new Date(j.at).toLocaleString(),
  );
  if (j.items.length) {
    const details = node(el, "details");
    details.open = !!expanded;
    node(details, "summary", j.items.length + " source excerpts");
    for (const item of j.items) {
      node(details, "b", item.title + " · " + item.source);
      node(details, "p", item.body);
      node(details, "small", item.url);
    }
  }
  const buttons = node(el, "div", "", "workRow");
  if (["ready", "partial"].includes(status)) {
    control(buttons, "Save report", () => studioAction("report", { id }));
    control(buttons, "Save slides", () => studioAction("slides", { id }));
  }
  if (
    j.type === "research" &&
    ["partial", "unavailable", "interrupted", "missed"].includes(status)
  )
    control(buttons, "Try again", () => studioAction("retry", { id }));
  control(
    buttons,
    ["working", "scheduled"].includes(status) ? "Cancel" : "Remove",
    () => studioAction("remove", { id }),
  );
  if (j.document) {
    node(el, "p", "Saved in Documents · " + j.document.name);
    const row = node(el, "div", "", "workRow");
    const to = node(row, "input");
    to.type = "email";
    to.placeholder = "Recipient for attached file";
    to.setAttribute("aria-label", "Email recipient");
    control(row, "Save email draft", () =>
      studioAction("draft", { id, to: to.value.trim() }),
    );
    node(
      el,
      "small",
      j.email
        ? "Unsent in Documents · " + j.email
        : "Saves an unsent .eml file in Documents. Review it in your mail app.",
    );
  }
}
let savedKey;
function paintTasks(data) {
  const { jobs, routines, facts, suggestions } = data;
  $("taskStorage").textContent = data.storageError
    ? "Device storage unavailable. New changes only last for this session."
    : data.persist
      ? "Saved on this device with encryption. Exported files in Documents are separate."
      : "Session only. Device encryption unavailable.";
  const count = jobs.filter((j) =>
    ["working", "due", "missed", "interrupted"].includes(j.status),
  ).length;
  $("taskCount").hidden = !count;
  $("taskCount").textContent = count;
  // Repaint individual jobs. Other tasks may finish while a recipient is being typed.
  const list = $("jobList");
  for (const el of Array.from(list.children))
    if (!jobs.some((j) => j.id === el.dataset.job)) el.remove();
  jobs.forEach((job, i) => {
    let el = list.children[i];
    if (el?.dataset.job !== job.id) {
      el = document.createElement("div");
      el.dataset.job = job.id;
      list.insertBefore(el, list.children[i] || null);
    }
    const key = [job.status, job.checked, job.document?.name, job.email].join(
      "/",
    );
    if (el.dataset.key !== key) {
      renderJob(el, job);
      el.dataset.key = key;
    }
  });
  const key = JSON.stringify([routines, facts, suggestions]);
  if (key === savedKey) return;
  savedKey = key;
  $("suggested").replaceChildren();
  for (const text of suggestions)
    control($("suggested"), "Use repeated command · " + text, () => {
      $("steps").value = text;
      $("phrase").focus();
    });
  for (const [container, items, routine] of [
    ["savedPhrases", routines, true],
    ["savedFacts", facts, false],
  ]) {
    const area = $(container);
    area.replaceChildren();
    for (const { name, text } of items) {
      const row = node(area, "div", "", "workRow savedRow");
      const title = node(row, "div");
      node(title, "b", name);
      node(title, "p", text);
      if (routine)
        control(row, "Run", () => action("send", "run routine " + name));
      control(row, "Edit", () => {
        $(routine ? "phrase" : "factKey").value = name;
        $(routine ? "steps" : "factText").value = text;
        $(routine ? "steps" : "factText").focus();
      });
      control(row, "Remove", () =>
        studioAction(routine ? "deleteRoutine" : "deleteFact", { name }),
      );
    }
  }
}
action("state");

// OsmoDive Live Split-Pane Composer & Divided Tasks Controller
(() => {
  const dive = window.OsmoDive;
  const input = $("diveInput");
  const board = $("diveBoard");
  if (!dive || !input || !board) return;

  const intentEl = $("diveIntent");
  const pauseEl = $("divePause");
  const earlyEl = $("diveEarly");
  const summaryEl = $("diveSummary");
  const statsEl = $("diveStats");
  const instantEl = $("diveInstant");
  const parallelEl = $("diveParallel");
  const asksEl = $("diveAsks");
  const applyBtn = $("diveApply");
  const clearBtn = $("diveClear");

  const PRESETS = [
    "Open Chrome, search YouTube for jazz, then open Notepad",
    "Check email and also open Calculator",
    "Open Google, new tab in Chrome, also scroll down a lot",
  ];

  let tracker = new dive.Clauses.Tracker();
  let currentPlan = null;
  let activeRunner = null;
  let pauseTimer = null;
  let dispatchTail = Promise.resolve();
  const instantStarted = new Set();

  function busySend(result) {
    return (
      typeof result === "string" &&
      /^(Stop|Finish) the current task first\.$/i.test(result)
    );
  }

  function enqueueDispatch(work) {
    const run = dispatchTail.then(work, work);
    dispatchTail = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  async function sendTask(text) {
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      try {
        const d = await pilot.send("send", text);
        if (busySend(d)) {
          await new Promise((r) => setTimeout(r, 80));
          continue;
        }
        if (typeof d === "string") {
          toast(d);
          return false;
        }
        if (d) paint(d);
        return true;
      } catch {
        toast("Could not complete that action. Check Settings.");
        return false;
      }
    }
    toast("Stop the current task first.");
    return false;
  }

  function planItemForClause(plan, clause) {
    if (!plan || !clause) return null;
    for (const lane of plan.lanes) {
      const item = lane.items.find((entry) => entry.key === clause.key);
      if (item) return item;
    }
    return null;
  }

  function remainingPlan(plan) {
    if (!plan) return plan;
    const lanes = plan.lanes
      .map((lane) => ({
        ...lane,
        items: lane.items.filter((item) => !instantStarted.has(item.key)),
      }))
      .filter((lane) => lane.items.length);
    return {
      ...plan,
      lanes,
      totalTasks: lanes.reduce((n, lane) => n + lane.items.length, 0),
    };
  }

  function setPill(el, text, cls = "") {
    if (!el) return;
    el.textContent = text;
    el.className = "divePill" + (cls ? " " + cls : "");
  }

  function renderPlan(plan) {
    currentPlan = plan;
    const labelMap = {
      ignore: ["Ready", "subtle"],
      stop: ["Stop", "danger"],
      off: ["Hands-free off", "warn"],
      request: [plan.correction ? "Correction" : "Request", plan.correction ? "warn" : "good"],
    };
    const [intentText, intentCls] = labelMap[plan.intent] || ["Ready", "subtle"];
    setPill(intentEl, intentText, intentCls);
    setPill(pauseEl, `Pause ${plan.pauseSec.toFixed(1)}s`, "subtle");

    const leads = plan.text ? dive.Live.opens(plan.text) : [];
    if (leads.length && leads[0].closed) {
      earlyEl.hidden = false;
      earlyEl.textContent = `Early open ready: ${leads.map((l) => l.name).join(" → ")}`;
    } else if (leads.length) {
      earlyEl.hidden = false;
      earlyEl.textContent = `Lead detected: open ${leads[0].name}`;
    } else {
      earlyEl.hidden = true;
    }

    const laneCount = plan.lanes.length;
    summaryEl.textContent = plan.totalTasks
      ? `${plan.totalTasks} ${plan.totalTasks === 1 ? "task" : "tasks"} · ${laneCount} ${laneCount === 1 ? "lane" : "lanes"}`
      : "0 tasks";
    statsEl.textContent = plan.totalTasks
      ? `${plan.localCount} local · ${plan.aiCount} AI${plan.riskyCount ? ` · ${plan.riskyCount} risky` : ""}`
      : "No tasks";

    board.replaceChildren();
    if (!plan.lanes.length) {
      const empty = node(board, "div", "", "diveEmpty");
      node(empty, "span", "Type on the left to split commands into parallel tasks live, or try:");
      for (const sample of PRESETS) {
        const b = node(empty, "button", sample, "divePreset");
        b.type = "button";
        b.onclick = () => {
          input.value = sample;
          tracker = new dive.Clauses.Tracker();
          instantStarted.clear();
          update(true);
          input.focus();
        };
      }
      return;
    }

    for (const lane of plan.lanes) {
      const card = node(board, "div", "", "diveLane");
      const head = node(card, "div", "", "diveLaneHead");
      node(
        head,
        "span",
        lane.parallel ? `Lane ${lane.lane + 1} · Parallel` : "Lane 1 · Sequential",
      );
      node(head, "span", `${lane.items.length} step${lane.items.length === 1 ? "" : "s"}`);

      for (const item of lane.items) {
        const row = node(card, "div", "", "diveTaskRow");
        node(row, "i", "", `diveDot ${item.status}`);
        const body = node(row, "div", "", "diveTaskBody");
        node(body, "div", item.text, "diveTaskText");

        const meta = node(body, "div", "", "diveTaskMeta");
        node(meta, "span", item.joiner, "divePill subtle");
        node(
          meta,
          "span",
          item.route === "local" ? "⚡ Zero-AI" : "AI Plan",
          item.route === "local" ? "divePill good" : "divePill",
        );
        if (item.safety.verdict === "confirm") {
          node(meta, "span", "Ask first", "divePill warn");
        } else if (item.safety.verdict === "deny") {
          node(meta, "span", "Blocked", "divePill danger");
        }
        if (item.stepSummary) {
          node(meta, "span", item.stepSummary, "diveStepPreview");
        }
        if (item.note) {
          node(meta, "span", item.note, "diveStepPreview");
        }

        const runOne = node(row, "button", item.status === "running" ? "…" : "Run", "diveRunOne");
        runOne.type = "button";
        runOne.disabled = item.safety.verdict === "deny" || item.status === "running";
        runOne.onclick = () => executeItem(item);
      }
    }
  }

  async function executeItem(item) {
    if (!item || item.safety.verdict === "deny") {
      toast(item?.safety?.reason || "Blocked by safety check.");
      return { ok: false, note: "Blocked" };
    }
    return enqueueDispatch(async () => {
      if (item.safety.verdict === "confirm") {
        const reason =
          item.safety.reason ||
          `This may be risky: ${item.text}. Run it anyway?`;
        const approved =
          typeof window.confirm === "function" ? window.confirm(reason) : false;
        if (!approved) {
          toast("Cancelled");
          return { ok: false, note: "Cancelled" };
        }
      }
      if (item.match && item.match.kind === "stop") {
        await action("stop");
        return { ok: true, note: "Stopped" };
      }
      const ok = await sendTask(item.text);
      return ok ? { ok: true, note: "Sent" } : { ok: false, note: "Waiting" };
    });
  }

  function update(paused = false) {
    const plan = dive.TaskQueue.analyze(input.value, {
      asks: asksEl.checked,
      simultaneous: parallelEl.checked,
      paused,
    });
    renderPlan(plan);

    if (instantEl.checked && !paused && plan.intent === "request") {
      const ready = tracker.feed(input.value, false);
      for (const c of ready) {
        const item = planItemForClause(plan, c);
        const router = new dive.Router.DiveRouter();
        const m = (item && item.match) || router.match(c.text);
        const verdict = item?.safety?.verdict || dive.Safety.assessClause(c.text).verdict;
        if (
          item &&
          item.safety.verdict === "allow" &&
          m &&
          m.kind === "steps" &&
          m.steps.every((s) => !dive.Clauses.waits(s, verdict))
        ) {
          tracker.start(c);
          instantStarted.add(c.key);
          toast(`Instant: ${c.text}`);
          void executeItem(item).then((res) => {
            if (!res?.ok) instantStarted.delete(c.key);
          });
        }
      }
    }
  }

  input.addEventListener("input", () => {
    clearTimeout(pauseTimer);
    if (!input.value.trim()) {
      tracker = new dive.Clauses.Tracker();
      instantStarted.clear();
    }
    update(false);
    const ms = Math.round(dive.OpenTalk.pauseAfter(input.value) * 1000);
    pauseTimer = setTimeout(() => update(true), ms);
  });

  input.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      applyBtn.click();
    }
  });

  parallelEl.addEventListener("change", () => update(true));
  asksEl.addEventListener("change", () => update(true));

  clearBtn.addEventListener("click", () => {
    input.value = "";
    tracker = new dive.Clauses.Tracker();
    instantStarted.clear();
    if (activeRunner) activeRunner.stopAll();
    update(true);
    input.focus();
  });

  applyBtn.addEventListener("click", async () => {
    if (!input.value.trim()) return;
    update(true);
    if (!currentPlan || !currentPlan.lanes.length) return;
    if (currentPlan.intent === "stop") {
      await action("stop");
      return;
    }
    applyBtn.disabled = true;
    const plan = remainingPlan(currentPlan);
    if (!plan.lanes.length) {
      applyBtn.disabled = false;
      return;
    }
    activeRunner = new dive.TaskQueue.LaneRunner(
      (item) => executeItem(item),
      () => renderPlan(currentPlan),
    );
    try {
      await activeRunner.runPlan(plan);
    } finally {
      applyBtn.disabled = false;
      activeRunner = null;
    }
  });

  update(true);
})();

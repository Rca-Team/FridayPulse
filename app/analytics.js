const { randomUUID } = require("node:crypto");
const https = require("node:https");

const defaultHost = "https://us.i.posthog.com";
const timeoutMs = 8000;
const events = new Set([
  "desktop_open",
  "desktop_close",
  "first_opt_in",
  "voice_started",
  "command_started",
  "update_downloaded",
  "update_installed",
  "active_minute",
  "command_result",
  "voice_wake_quality",
  "osmodive_plan_outcome",
  "auto_update_health",
]);
const providers = new Set([
  "gemini",
  "api",
  "openai",
  "chatgpt",
  "google",
  "routerlive",
  "local",
  "custom",
  "openrouter",
  "deepseek",
  "codex",
  "vercel",
]);
const outcomes = {
  command_result: new Set(["ok", "error", "cancelled"]),
  voice_wake_quality: new Set(["triggered", "false_trigger", "mic_error"]),
};
const statuses = new Set(["confirmed", "rejected", "failed"]);
const stages = new Set(["checked", "downloaded", "installed", "failed"]);
const buckets = new Set(["under_1s", "1_to_5s", "5_to_15s", "over_15s"]);
const propertyKeys = new Set([
  "desktop_os",
  "desktop_version",
  "provider_group",
  "active_seconds",
  "outcome",
  "latency_bucket",
  "lane_count",
  "status",
  "stage",
]);
const officialHosts = new Set([
  "us.i.posthog.com",
  "eu.i.posthog.com",
  "app.posthog.com",
  "us.posthog.com",
  "eu.posthog.com",
]);

function envValue(env, names) {
  for (const name of names) {
    const value = env?.[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}
function readConfig(env = process.env) {
  const key = envValue(env, ["FRIDAY_POSTHOG_KEY", "POSTHOG_API_KEY"]);
  const host = envValue(env, ["FRIDAY_POSTHOG_HOST", "POSTHOG_HOST"]) || defaultHost;
  return { key, host, url: captureUrl(host) };
}
function parseHost(host) {
  try {
    const u = new URL(host);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      u.search ||
      u.hash
    )
      return;
    if (u.pathname && u.pathname !== "/") return;
    if (!/^[a-z0-9.-]+$/i.test(u.hostname) || u.hostname.includes("..")) return;
    return u;
  } catch {}
}
function hostAllowed(hostname, configuredHost) {
  if (officialHosts.has(hostname) || hostname.endsWith(".posthog.com"))
    return true;
  const configured = parseHost(configuredHost);
  return !!configured && configured.hostname === hostname;
}
function captureUrl(host = defaultHost) {
  const u = parseHost(host);
  if (!u || !hostAllowed(u.hostname, host)) return;
  return "https://" + u.hostname + "/capture/";
}
function allowed(url, env = process.env) {
  try {
    const expected = readConfig(env).url;
    if (!expected) return false;
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.href === expected
    );
  } catch {
    return false;
  }
}
function desktopOs(platform) {
  return platform === "darwin" ? "macOS" : "Windows";
}
function safeVersion(version) {
  return typeof version === "string" &&
    /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(version)
    ? version
    : undefined;
}
function providerGroup(provider) {
  return providers.has(provider) ? provider : "other";
}
function latencyBucket(value) {
  if (buckets.has(value)) return value;
  const ms = Number(value);
  if (!Number.isFinite(ms) || ms < 0) return;
  if (ms < 1000) return "under_1s";
  if (ms < 5000) return "1_to_5s";
  if (ms < 15000) return "5_to_15s";
  return "over_15s";
}
function extraOf(extra) {
  if (!extra) return {};
  if (typeof extra === "string") return { provider: extra };
  if (typeof extra === "object") return extra;
  return {};
}
function payload(name, platform, version, extra) {
  if (!events.has(name)) return;
  const input = extraOf(extra);
  const params = {
    desktop_os: desktopOs(platform),
  };
  const desktopVersion = safeVersion(version);
  if (desktopVersion) params.desktop_version = desktopVersion;
  if (
    name === "voice_started" ||
    name === "command_started" ||
    name === "command_result"
  )
    params.provider_group = providerGroup(input.provider || input.provider_group);
  if (name === "active_minute") params.active_seconds = 60;
  if (name === "command_result") {
    if (!outcomes.command_result.has(input.outcome)) return;
    const bucket = latencyBucket(input.latency_bucket ?? input.latency_ms);
    if (!bucket) return;
    params.outcome = input.outcome;
    params.latency_bucket = bucket;
  }
  if (name === "voice_wake_quality") {
    if (!outcomes.voice_wake_quality.has(input.outcome)) return;
    params.outcome = input.outcome;
  }
  if (name === "osmodive_plan_outcome") {
    const lanes = Number(input.lane_count);
    if (!Number.isInteger(lanes) || lanes < 0 || lanes > 8) return;
    if (!statuses.has(input.status)) return;
    params.lane_count = lanes;
    params.status = input.status;
  }
  if (name === "auto_update_health") {
    if (!stages.has(input.stage)) return;
    params.stage = input.stage;
  }
  return params;
}
function sanitize(params) {
  if (!params || typeof params !== "object") return;
  const clean = {};
  for (const key of Object.keys(params)) {
    if (!propertyKeys.has(key)) continue;
    const value = params[key];
    if (key === "desktop_os" && (value === "Windows" || value === "macOS"))
      clean[key] = value;
    else if (key === "desktop_version" && safeVersion(value)) clean[key] = value;
    else if (
      key === "provider_group" &&
      (providers.has(value) || value === "other")
    )
      clean[key] = value;
    else if (key === "active_seconds" && value === 60) clean[key] = 60;
    else if (
      key === "outcome" &&
      (outcomes.command_result.has(value) ||
        outcomes.voice_wake_quality.has(value))
    )
      clean[key] = value;
    else if (key === "latency_bucket" && buckets.has(value)) clean[key] = value;
    else if (
      key === "lane_count" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 8
    )
      clean[key] = value;
    else if (key === "status" && statuses.has(value)) clean[key] = value;
    else if (key === "stage" && stages.has(value)) clean[key] = value;
  }
  if (clean.desktop_os !== "Windows" && clean.desktop_os !== "macOS") return;
  return clean;
}
function captureBody(apiKey, distinctId, name, params) {
  if (!apiKey || !events.has(name) || !/^[a-f0-9-]{36}$/.test(distinctId))
    return;
  const properties = sanitize(params);
  if (!properties) return;
  return JSON.stringify({
    api_key: apiKey,
    event: name,
    distinct_id: distinctId,
    properties: {
      ...properties,
      $process_person_profile: false,
    },
  });
}
function postJson(url, body, env = process.env) {
  return new Promise((resolve, reject) => {
    if (!allowed(url, env)) return reject(Error("blocked"));
    const u = new URL(url);
    const req = https.request(
      {
        hostname: u.hostname,
        path: u.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          Accept: "application/json",
        },
        timeout: timeoutMs,
        servername: u.hostname,
      },
      (res) => {
        res.resume();
        if (res.statusCode >= 300 && res.statusCode < 400) {
          reject(Error("redirect"));
          return;
        }
        resolve(res.statusCode);
      },
    );
    req.on("timeout", () => {
      req.destroy();
      reject(Error("timeout"));
    });
    req.on("error", reject);
    req.end(body);
  });
}
function createTransport(distinctId, intercept, options = {}) {
  const env = options.env || process.env;
  const settings = readConfig(env);
  const request = options.request || ((url, body) => postJson(url, body, env));
  const noop = {
    async send() {},
    close() {},
  };
  if (!settings.key || !settings.url || !/^[a-f0-9-]{36}$/.test(distinctId))
    return noop;
  return {
    async send(name, params) {
      const body = captureBody(settings.key, distinctId, name, params);
      if (!body || !allowed(settings.url, env)) return;
      if (typeof intercept === "function")
        return intercept({
          url: settings.url,
          method: "POST",
          body,
          name,
          params: sanitize(params),
        });
      await request(settings.url, body);
    },
    close() {},
  };
}

function analytics({
  version,
  platform,
  save,
  active,
  open = createTransport,
}) {
  let transport, timer;
  const send = (name, extra) => {
    if (!transport) return;
    const params = payload(name, platform, version, extra);
    if (params) transport.send(name, params).catch(() => {});
  };
  function start(saved) {
    if (
      transport ||
      !["win32", "darwin"].includes(platform) ||
      !/^[a-f0-9-]{36}$/.test(saved?.key)
    )
      return;
    transport = open(saved.key);
    send("desktop_open");
    if (saved.version !== version) {
      send("update_installed");
      send("auto_update_health", { stage: "installed" });
      save({ ...saved, version });
    }
    timer = setInterval(() => {
      if (active()) send("active_minute");
    }, 60000);
    timer.unref();
  }
  function toggle(enabled) {
    if (enabled === true && !transport) {
      const next = { key: randomUUID(), version };
      save(next);
      start(next);
      send("first_opt_in");
    } else if (enabled === false) {
      clearInterval(timer);
      const old = transport;
      transport = null;
      save(null);
      return old?.close(true);
    }
  }
  return {
    start,
    toggle,
    send,
    get enabled() {
      return !!transport;
    },
    end() {
      clearInterval(timer);
      send("desktop_close");
    },
  };
}
module.exports = {
  analytics,
  createTransport,
  allowed,
  payload,
  readConfig,
  captureBody,
  sanitize,
  latencyBucket,
};

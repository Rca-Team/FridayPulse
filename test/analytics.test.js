const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  analytics,
  payload,
  allowed,
  createTransport,
  captureBody,
  sanitize,
  readConfig,
} = require("../app/analytics");

const uuid = "123e4567-e89b-12d3-a456-426614174000";
const posthogEnv = {
  FRIDAY_POSTHOG_KEY: "phc_test_project_key",
};

for (const platform of ["win32", "darwin"]) {
  test(
    platform + " analytics are opt-in, revocable and do not transmit free text",
    async (t) => {
      t.mock.timers.enable({ apis: ["setInterval"] });
      let saved,
        active = false,
        cleared = false;
      const events = [];
      const opts = {
        platform,
        version: "0.5.0",
        active: () => active,
        save: (value) => {
          saved = value;
        },
        open: () => ({
          send: async (name, params) => events.push([name, params]),
          close: (clear) => {
            cleared = clear;
          },
        }),
      };
      const m = analytics(opts);
      m.start(null);
      m.send("desktop_open");
      assert.equal(events.length, 0);
      m.toggle(true);
      m.toggle(true);
      assert.equal(events.length, 2);
      m.send("voice_started", "gemini");
      m.send("command_started", "private prompt");
      m.send("private prompt");
      assert.equal(events[2][1].provider_group, "gemini");
      assert.equal(events[3][1].provider_group, "other");
      assert.equal(
        events[3][1].desktop_os,
        platform === "darwin" ? "macOS" : "Windows",
      );
      assert.ok(!JSON.stringify(events).includes("private prompt"));
      t.mock.timers.tick(60000);
      assert.equal(events.length, 4);
      active = true;
      t.mock.timers.tick(60000);
      assert.equal(events.at(-1)[0], "active_minute");
      m.end();
      assert.equal(events.at(-1)[0], "desktop_close");
      const next = analytics({ ...opts, version: "0.6.0" });
      next.start(saved);
      assert.equal(events.at(-2)[0], "update_installed");
      assert.deepEqual(events.at(-1), [
        "auto_update_health",
        {
          desktop_os: platform === "darwin" ? "macOS" : "Windows",
          desktop_version: "0.6.0",
          stage: "installed",
        },
      ]);
      const count = events.length;
      await next.toggle(false);
      assert.equal(saved, null);
      assert.ok(cleared);
      t.mock.timers.tick(120000);
      next.send("voice_started", "google");
      assert.equal(events.length, count);
    },
  );
}

test("analytics allowlist rejects wrong hosts, streams and unknown actions", () => {
  const url = "https://us.i.posthog.com/capture/";
  assert.ok(allowed(url, posthogEnv));
  for (const bad of [
    url.replace("us.i.posthog.com", "evil.example"),
    url.replace("https", "http"),
    url.replace("/capture/", "/collect/"),
    url + "?redirect=https://evil.example",
    "https://app.posthog.com/capture/",
    "https://us.i.posthog.com:444/capture/",
    "https://user:pass@us.i.posthog.com/capture/",
  ])
    assert.equal(allowed(bad, posthogEnv), false);
  assert.equal(payload("custom_event", "win32", "0.5.0"), undefined);
});

test("unconfigured analytics transport no-ops without network requests", async () => {
  let called = 0;
  const transport = createTransport(uuid, undefined, {
    env: {},
    request: async () => {
      called++;
    },
  });
  await transport.send("desktop_open", {
    desktop_os: "Windows",
    desktop_version: "0.5.0",
  });
  assert.equal(called, 0);
  assert.equal(readConfig({}).key, "");
});

test("configured transport posts only allowlisted PostHog capture payloads", async () => {
  const calls = [];
  const transport = createTransport(uuid, undefined, {
    env: posthogEnv,
    request: async (url, body) => {
      calls.push([url, JSON.parse(body)]);
    },
  });
  await transport.send("desktop_open", {
    desktop_os: "Windows",
    desktop_version: "0.5.0",
    prompt: "open secret file.txt",
    url: "https://example.com/private",
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "https://us.i.posthog.com/capture/");
  assert.equal(calls[0][1].event, "desktop_open");
  assert.equal(calls[0][1].distinct_id, uuid);
  assert.equal(calls[0][1].api_key, "phc_test_project_key");
  assert.deepEqual(calls[0][1].properties, {
    desktop_os: "Windows",
    desktop_version: "0.5.0",
    $process_person_profile: false,
  });
  const encoded = JSON.stringify(calls[0][1]);
  for (const leak of [
    "open secret file.txt",
    "https://example.com/private",
    "prompt",
  ])
    assert.ok(!encoded.includes(leak));
});

test("payloads keep lifecycle events and add coarse reliability fields", () => {
  assert.deepEqual(payload("desktop_open", "darwin", "0.9.2"), {
    desktop_os: "macOS",
    desktop_version: "0.9.2",
  });
  assert.deepEqual(
    payload("command_result", "win32", "0.9.2", {
      outcome: "ok",
      provider: "gemini",
      latency_ms: 2400,
      prompt: "private prompt",
    }),
    {
      desktop_os: "Windows",
      desktop_version: "0.9.2",
      provider_group: "gemini",
      outcome: "ok",
      latency_bucket: "1_to_5s",
    },
  );
  assert.equal(
    payload("command_result", "win32", "0.9.2", {
      outcome: "exploded",
      provider: "gemini",
      latency_ms: 10,
    }),
    undefined,
  );
  assert.deepEqual(
    payload("voice_wake_quality", "win32", "0.9.2", {
      outcome: "false_trigger",
      transcript: "hey friday open payroll",
    }),
    {
      desktop_os: "Windows",
      desktop_version: "0.9.2",
      outcome: "false_trigger",
    },
  );
  assert.deepEqual(
    payload("osmodive_plan_outcome", "darwin", "0.9.2", {
      lane_count: 2,
      status: "confirmed",
      text: "Open Chrome and email the report",
    }),
    {
      desktop_os: "macOS",
      desktop_version: "0.9.2",
      lane_count: 2,
      status: "confirmed",
    },
  );
  assert.deepEqual(
    payload("auto_update_health", "win32", "0.9.2", {
      stage: "failed",
      detail: "sha512 mismatch for Friday-Setup.exe",
    }),
    {
      desktop_os: "Windows",
      desktop_version: "0.9.2",
      stage: "failed",
    },
  );
  const cleaned = sanitize({
    desktop_os: "Windows",
    desktop_version: "0.9.2",
    filename: "taxes.pdf",
    screen: "Account balance",
  });
  assert.deepEqual(cleaned, {
    desktop_os: "Windows",
    desktop_version: "0.9.2",
  });
  const body = captureBody(
    "phc_test_project_key",
    uuid,
    "command_started",
    payload("command_started", "win32", "0.9.2", "private prompt"),
  );
  assert.ok(body);
  assert.ok(!body.includes("private prompt"));
});

test("analytics send path drops free text from new reliability events", () => {
  const events = [];
  const m = analytics({
    platform: "win32",
    version: "0.9.2",
    active: () => false,
    save: () => {},
    open: () => ({
      send: async (name, params) => events.push([name, params]),
      close: () => {},
    }),
  });
  m.toggle(true);
  m.send("command_result", {
    outcome: "error",
    provider: "openai",
    latency_bucket: "under_1s",
    message: "ENOENT /home/me/secret.txt",
  });
  m.send("voice_wake_quality", {
    outcome: "mic_error",
    device: "USB Microphone",
  });
  m.send("osmodive_plan_outcome", {
    lane_count: 3,
    status: "rejected",
    input: "wire money to vendor",
  });
  const encoded = JSON.stringify(events);
  for (const leak of [
    "ENOENT",
    "secret.txt",
    "USB Microphone",
    "wire money",
  ])
    assert.ok(!encoded.includes(leak));
  assert.equal(events.at(-3)[1].outcome, "error");
  assert.equal(events.at(-2)[1].outcome, "mic_error");
  assert.equal(events.at(-1)[1].status, "rejected");
});

test("POSTHOG_API_KEY is accepted as a fallback project key", () => {
  assert.equal(
    readConfig({ POSTHOG_API_KEY: "phc_fallback_key" }).url,
    "https://us.i.posthog.com/capture/",
  );
  assert.equal(
    allowed("https://eu.i.posthog.com/capture/", {
      POSTHOG_API_KEY: "phc_fallback_key",
      POSTHOG_HOST: "https://eu.i.posthog.com",
    }),
    true,
  );
});

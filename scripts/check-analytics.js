const { createTransport, payload } = require("../app/analytics");
const { randomUUID } = require("node:crypto");

const key = randomUUID();
process.env.FRIDAY_POSTHOG_KEY =
  process.env.FRIDAY_POSTHOG_KEY || "phc_local_analytics_check";

const timer = setTimeout(() => {
  console.error("No event captured");
  process.exit(1);
}, 8000);

const transport = createTransport(key, async (request) => {
  const body = JSON.parse(request.body);
  const captured =
    request.url === "https://us.i.posthog.com/capture/" &&
    body.event === "desktop_open" &&
    body.distinct_id === key &&
    body.properties?.desktop_os === "Windows" &&
    !JSON.stringify(body).includes("private prompt");
  console.log("Captured locally", captured);
  if (!captured) process.exit(1);
  clearTimeout(timer);
});

transport
  .send(
    "desktop_open",
    payload("desktop_open", "win32", require("../package.json").version),
  )
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

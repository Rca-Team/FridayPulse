# Friday desktop measurement

Friday sends optional desktop events to PostHog Free with a direct Node HTTPS
`POST` to the capture endpoint. The default host is `https://us.i.posthog.com`.
Set `FRIDAY_POSTHOG_KEY` (or `POSTHOG_API_KEY`) to the project API key from a
free PostHog project. Optionally set `FRIDAY_POSTHOG_HOST` or `POSTHOG_HOST`
to another HTTPS PostHog capture host. If no key is configured, analytics is a
no-op and makes no network requests.

Create a free PostHog project at [https://posthog.com](https://posthog.com)
(Free tier, no card required), copy the project API key, and export it before
launching Friday:

```bash
export FRIDAY_POSTHOG_KEY=phc_your_project_key
```

The GitHub repository page does not send these events.

## Reading reports

Use PostHog **Activity** or **Product analytics** for recent events. An active
user is not necessarily online right now. Only opted-in devices that can reach
PostHog are represented. A user with two devices can count twice. Clearing
analytics data or re-enabling analytics can create a new identity.

| Event | Meaning |
| --- | --- |
| `first_opt_in` | A new consent period, not an installation count |
| `desktop_open` | Start of measurement at launch or when enabled |
| `desktop_close` | Best-effort quit signal. Fast shutdown or a crash can prevent delivery |
| `active_minute` | One sample per minute during a task, voice session or focused use with recent input. Multiply the event count by 60 for estimated seconds |
| `command_started` | A command routed to the desktop handler or web shortcut |
| `command_result` | Coarse command outcome (`ok`, `error` or `cancelled`) with provider category and latency bucket |
| `voice_started` | A voice session or local dictation started |
| `voice_wake_quality` | Wake listener outcome (`triggered`, `false_trigger` or `mic_error`) |
| `osmodive_plan_outcome` | OsmoDive plan result (`confirmed`, `rejected` or `failed`) and lane count |
| `update_downloaded` | The in-app updater completed its download |
| `update_installed` | A different version launched since the previous measured run, including manual changes |
| `auto_update_health` | Updater stage (`checked`, `downloaded`, `installed` or `failed`) |

Event properties are limited to `desktop_version`, `desktop_os`,
`provider_group`, `active_seconds`, `outcome`, `latency_bucket`, `lane_count`,
`status` and `stage`. Commands, filenames, URLs, screen text and model
responses are never included. The provider category describes the selected
route, not a successful API request or token usage.

## Verification

Run `node --test test/analytics.test.js` for the consent, allowlist, no-op and
event policy. Run `node scripts/check-analytics.js` to capture a local PostHog
payload without forwarding it. Run `node scripts/start.js scripts/check-update-ui.js`
to test the dashboard toggle. For an end-to-end check, use a consenting test
device with `FRIDAY_POSTHOG_KEY` set and look for `desktop_open` in the PostHog
project. Offline events are not stored for replay.

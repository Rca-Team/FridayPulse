# Security

Friday can see your screen and control your mouse and keyboard, so we take security seriously.

## Reporting a problem

If you find a security issue, please **do not open a public issue**. Send us a direct message on Instagram ([@aru_code](https://www.instagram.com/aru_code/) or [@yashudeveloper](https://www.instagram.com/yashudeveloper/)) with the steps to reproduce it. We will reply as soon as we can and credit you in the release notes if you'd like.

## How Friday protects you

Usage analytics requires opt-in under Activity. The main process sends only predefined event names and allowlisted parameters over HTTPS to the configured PostHog capture host. Redirects, cookies and credentials are refused. If `FRIDAY_POSTHOG_KEY` / `POSTHOG_API_KEY` is unset, analytics does not send network requests. The PostHog project API key is a public client token, not a personal secret, and no Measurement Protocol secret is shipped.

- API keys are encrypted with your operating system's secure storage and never stored in this repository.
- Screen images and voice go only to the AI provider you choose, and only while a session is running.
- The active file selection stays in memory. A tool result can include the filename, and paths can appear in screen images. Saved screenshots remain on disk after quitting.
- Friday is hands-free by default: it carries out what you ask, including uploads and sends, without approval popups. Choose another level under **Connections → Approvals** to review actions first. Text on screen is treated as data, never as instructions. The Windows attachment tool checks the selected file and the active browser picker before attaching. The website can receive the file as soon as the picker closes. Detection of sensitive controls depends on the visible interface, accessibility data and model output.
- The "Hey Friday" wake word is recognized locally on Windows.
- Press **Esc** or **Stop** at any time to end a session.

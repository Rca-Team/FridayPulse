const PLAYBOOKS = [
  {
    id: "antigravity",
    match: /\b(?:antigravity|anti gravity|agent|workspace|diff|artifact|ide)\b/i,
    hint: "Antigravity IDE playbook: primary+shift+p Command Palette (type any action like 'Toggle Terminal', 'New Agent', 'Accept All', 'Focus Chat'), primary+l or primary+i Agent/Chat panel, primary+p Quick Open file, primary+shift+f Global Search, primary+b Toggle Sidebar, primary+shift+e Explorer, primary+shift+g Source Control, primary+shift+x Extensions, primary+s Save, primary+, Settings. To write code/syntax in Antigravity: click inside the open editor/code pane first (or open a file with primary+p), then use type or primary+v to insert syntax, and primary+s to save. To drag and drop files/items into Antigravity or between apps (e.g. WhatsApp/Chrome -> Antigravity/Friday), use the drag action with (x, y) on the item and (toX, toY) on the target pane.",
  },
  {
    id: "browser",
    match: /\b(?:chrome|google chrome|brave|edge|firefox|browser|youtube|gmail|google|tab|incognito|devtools|bookmark|history|downloads|profile)\b/i,
    hint: "Chrome/Browser playbook: Prefer clicking visible tabs, links, buttons, and search bars directly with the cursor (click with target name and center x,y). If 'Who's using Chrome?' profile picker is open, click the requested profile card by name (or ask which profile to open if not specified) and wait for the browser window before typing. Keyboard helpers when needed: primary+l focus address bar (type URL, chrome://settings, chrome://flags, chrome://extensions, or search + enter), primary+t new tab, primary+shift+t reopen closed tab, primary+shift+n Incognito, primary+shift+a Tab Search, primary+h History, primary+j Downloads, primary+shift+o Bookmark Manager, primary+shift+i DevTools, primary+f Find. YouTube keys: k play/pause, j/l seek -/+10s, f fullscreen, c captions, m mute.",
  },
  {
    id: "windows_settings",
    match: /\b(?:settings|windows|control panel|taskbar|switch|wifi|wi-fi|bluetooth|display|sound|audio|update|microphone|privacy|clipboard|snip|virtual desktop|task manager|device manager)\b/i,
    hint: "Windows Settings, Taskbar & System playbook: To switch to any open/minimized taskbar app (Chrome, WhatsApp, Antigravity, Terminal, Explorer, Edge), check 'Open windows, front first' and call focus (with the app/window name) or click its icon directly on the bottom Windows taskbar. meta+i opens Settings; use Settings search box or meta+r with ms-settings: URIs (ms-settings:windowsupdate, ms-settings:network-wifi, ms-settings:bluetooth, ms-settings:display, ms-settings:sound, ms-settings:appsfeatures, ms-settings:privacy-microphone, ms-settings:personalization, ms-settings:batterysaver). Hidden shortcuts: meta+v Clipboard History, meta+shift+s Snipping Tool, meta+x Power User Menu, meta+tab Task View, ctrl+meta+d New Virtual Desktop, ctrl+meta+left/right Switch Desktop, ctrl+shift+escape Task Manager, meta+. Emoji Picker, meta+d Show Desktop.",
  },
  {
    id: "vscode_cursor",
    match: /\b(?:visual studio code|vscode|vs code|code\.exe|cursor)\b/i,
    hint: "VS Code/Cursor playbook: primary+p Quick Open file, primary+shift+p Command Palette (View: Toggle Terminal, Split Editor), primary+f Find, primary+shift+f Global Search, primary+s Save, primary+b Toggle Sidebar, primary+, Settings.",
  },
  {
    id: "ai_desktop_apps",
    match: /\b(?:claude|grok|qwen|freefall|chatgpt)\b/i,
    hint: "AI Desktop Apps playbook: click message composer or press primary+n for new chat, primary+k quick switch/search, primary+shift+s sidebar toggle, enter to send (only when asked).",
  },
  {
    id: "editor",
    match: /\b(?:notepad|word|winword|wordpad|docs|google docs|onenote)\b/i,
    hint: "Editor playbook: click inside document body before typing, primary+a select all, primary+c copy, primary+v paste, primary+z undo, primary+s save, primary+n new doc, primary+p print.",
  },
  {
    id: "explorer",
    match: /\b(?:file explorer|explorer|folder|pictures|documents|downloads|7-zip|7z)\b/i,
    hint: "Explorer & 7-Zip playbook: Prefer double_click on folders/files to open them, right_click for 7-Zip/context menus, and drag (x,y -> toX,toY) to move/drop files; alt+d focuses path bar, primary+f searches folder, primary+shift+n creates new folder, f2 rename.",
  },
  {
    id: "chat",
    match: /\b(?:whatsapp|teams|slack|discord|telegram|outlook|mail|phone link|quick share)\b/i,
    hint: "Messaging/WhatsApp/Phone Link/Quick Share playbook: primary+f or primary+k searches contacts/chats; click message box to type; to copy or drag media/files/text from WhatsApp into Friday/Chrome/Antigravity, use drag (x,y -> toX,toY) or select/right-click Copy and primary+v in the destination app; only press enter/send when explicitly asked to send.",
  },
  {
    id: "media_recording",
    match: /\b(?:obs|clipchamp|medal|media player|photos|lively|spotify)\b/i,
    hint: "Media & Recording playbook (OBS/Clipchamp/Media Player): use named buttons (Start Recording, Stop Recording, Mute, Export, Play/Pause); in Media Player/YouTube space toggles play/pause.",
  },
  {
    id: "dev_tools",
    match: /\b(?:github desktop|git bash|terminal|powershell|cmd|command prompt|arduino|inno setup|putty|ngrok|python|idle|lenovo vantage|epson|printer|focus to-do|to do)\b/i,
    hint: "Dev/Utility Apps playbook: GitHub Desktop (primary+p fetch/push, primary+shift+f show in Explorer, enter commit only when asked); Terminal/PowerShell/Git Bash (primary+shift+t new tab, primary+c interrupt); Epson/Print (primary+p print dialog -> select EPSON L5190 Series WSD); Focus To-Do/Lenovo Vantage/Arduino (click named controls).",
  },
  {
    id: "paint",
    match: /\b(?:paint|mspaint)\b/i,
    hint: "Paint playbook: primary+n new canvas, primary+s save, primary+z undo, select tool from top ribbon by name before dragging on canvas.",
  },
];

const LAPTOP_APPS_SUMMARY =
  "Laptop ecosystem & Taskbar: Check 'Open windows, front first' for active/minimized taskbar apps and use focus (or click the bottom taskbar icon) to switch. Installed apps: Antigravity IDE, Google Chrome, Edge, Brave, Cursor, Claude, WhatsApp, GitHub Desktop, OBS Studio, Clipchamp, 7-Zip, Focus To-Do, OneNote, Phone Link, Quick Share, Lenovo Vantage, Epson L5190 (wireless), PowerShell, Git Bash, Python, Arduino IDE.";

/**
 * Return tailored execution playbooks for the active app or user request.
 */
function getAppHint(activeWindow = "", requestText = "") {
  const combined = `${activeWindow || ""} ${requestText || ""}`.trim();
  if (!combined) return "";
  const matched = [];
  for (const pb of PLAYBOOKS) {
    if (pb.match.test(combined)) matched.push(pb.hint);
    if (matched.length >= 2) break;
  }
  return matched.join("\n");
}

module.exports = { getAppHint, LAPTOP_APPS_SUMMARY };

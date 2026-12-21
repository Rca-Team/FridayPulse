# Friday — Full Setup, User Guide & Demo Video Playbook

**Friday** (*Made by Gaurav*) is a hands-free AI voice and screen-control copilot for Windows in **English, Hindi, and Hinglish**.

![Friday Demo](media/friday-demo.gif)

---

## 1. Full Setup Guide

### Option A: Install Using the Windows `.exe`
1. Run **`Friday-0.9.0-win-x64-Setup.exe`** (`dist/Friday-0.9.0-win-x64-Setup.exe`).
   - *Note:* If Windows SmartScreen appears on an unsigned build, click **More info → Run anyway**. For public distribution on Windows 11 PCs with **Smart App Control**, sign the installer with Microsoft Trusted Signing or an Authenticode certificate (`CSC_LINK` / `CSC_KEY_PASSWORD`).
2. Friday installs in one click, creates **Desktop** and **Start Menu** shortcuts, and opens automatically.

### Option B: Run from Source (Developer Mode)
```powershell
git clone <your-repo-url> Friday-op
cd Friday-op
npm ci
npm start
```

### First-Time Configuration (2 Minutes)
1. **Connect an AI Provider (`Connections` tab):**
   - **Recommended (Live Voice + Screen):** Click **Add API key**, paste a Google AI Studio key, and select **Gemini 4 Live** or **Gemini 3.8 Live**.
   - **ChatGPT / OpenAI:** Sign in with **ChatGPT via Codex** or paste an OpenAI API key (`GPT Realtime 2.1` / `GPT-6.1 Terra`).
   - **Other Providers:** OpenRouter, DeepSeek, Vercel AI Gateway, Custom OpenAI-compatible API, or local **Ollama** (`http://localhost:11434/v1`).
2. **Enable Wake Word (`Voice` tab):**
   - Ensure **English (US)** speech recognition is enabled in Windows Settings.
   - Click **Enable “Hey Friday”** (supports saying **"Friday"** or **"Hey Friday"**).
   - Spoken replies are enabled by default.
3. **Hands-Free Mode (`Connections → Desktop control`):**
   - **Hands-free for routine actions** is on by default—Friday executes routine steps immediately and only pauses for sensitive actions (like sending emails or deleting files).
4. **Wireless Printer (Optional):**
   - Any Wi-Fi/WSD printer connected in Windows (such as `EPSON L5190 Series`) is detected automatically.

---

## 2. Core & Advanced Use Cases

### Continuous On-the-Go Voice & Multi-Tasking
Say **"Friday"** or **"Hey Friday"**, or double-tap **Space** / press **Ctrl + Space** (or **Alt + Z**):
- *"Friday, Chrome open kar aur YouTube pe Arijit Singh songs chalao"*
- *"Notepad kholo aur likho: Kal 10 baje team meeting hai"*
- *"Chrome and Notepad side by side laga do"*
- *"Swap sides"* / *"Undo last layout"*
- *"Desktop dikhao"* / *"Sab minimize kar do"*

### Context-Aware Follow-Ups & Pronouns
Friday shares live open windows, recent actions, active files, printers, and preferences:
- *"Isko left side mein laga do"* (acts on the active window)
- *"Thoda aur neeche scroll karo"*
- *"What did I ask last?"*

### Wireless Printing
- *"Friday, wireless print karo"* (opens print dialog or prints the active file/screenshot)
- *"Print on Epson"* (prioritizes your matching WSD/wireless printer)
- *"Screenshot lo aur wireless print kar do"*

### Screenshots, Files & Email Drafts
- *"Screenshot lo"* (saves to `Pictures/Friday`)
- *"Screenshot lo, Gmail draft mein attach karo"*
- Use **Connections → Choose file** to select any local file for Friday to attach or print.

### Routines, Reminders & Research (`Tasks` tab)
- Save custom voice routines (e.g., **"Work mode"** → *"Open Gmail and Maps side by side"*).
- Schedule reminders or background research tasks with local notifications.

### Background & Tray Behavior
- Closing (`×`) minimizes Friday to the **System Tray** so wake words, double-tap **Space**, and the textured-glass floating bar stay ready.
- Click the **Tray icon** or relaunch Friday anytime to restore the full window.

---

## 3. Use-Case Demo Video Production Script (60 Seconds)

Use this shot-by-shot storyboard to record a clean product showcase video for YouTube, Instagram Reels, or LinkedIn.

| Time | Scene / Visual | Spoken / On-Screen Command | Caption Overlay |
| --- | --- | --- | --- |
| **0:00–0:08** | Clean desktop with Friday's textured-glass floating bar at top | *"Hey Friday"* | **Meet Friday — Your Hands-Free AI Copilot** |
| **0:08–0:18** | Floating bar glows cyan; Chrome & YouTube launch while user keeps speaking | *"Chrome open kar aur YouTube pe lo-fi music chalao"* | **Understands English, Hindi & Hinglish** |
| **0:18–0:30** | Notepad opens side-by-side next to Chrome; multi-line note types cleanly | *"Notepad kholo, dono ko side by side laga do, aur likho: Meeting at 10 AM"* | **On-the-Go Multi-Tasking & Smart Layouts** |
| **0:30–0:42** | Browser/document triggers wireless print to `EPSON L5190 Series` | *"Friday, wireless print karo"* | **Instant Wireless Printing** |
| **0:42–0:52** | Quick tour of Friday's Apple-glass 5-tab dashboard (**Home**, **Voice**, **Connections**, **Tasks**, **Activity**) | — | **Apple-Inspired Textured Glass UI** |
| **0:52–1:00** | Closing card with Friday squircle logo + **"Made by Gaurav"** | — | **Friday Desktop · Made by Gaurav** |

### Quick Recording Tips
- Record at **1920×1080 @ 60fps** using **OBS Studio** or **Win + Alt + R** (Xbox Game Bar).
- Use dark mode on Windows so Friday's translucent frosted-glass floating bar and cyan listening glow stand out sharply.
- Keep the microphone close for crisp wake-word chimes and instant response timing.

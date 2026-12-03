<div align="center">

<img src="media/icon.png" alt="Quota Pet Logo" width="110" />

# Quota Pet

**Live local quota monitor for Antigravity IDE — with pixel-art pets, 3D towns, progress rings, and smart reset countdowns.**

[![Version](https://img.shields.io/badge/version-1.2.5-10b981?style=flat-square)](https://marketplace.visualstudio.com/items?itemName=vedeshskhatri.quota-pet)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code-Marketplace-007acc?style=flat-square&logo=visualstudiocode)](https://marketplace.visualstudio.com/items?itemName=vedeshskhatri.quota-pet)
[![License: MIT](https://img.shields.io/badge/license-MIT-38bdf8?style=flat-square)](LICENSE)
[![Local Only](https://img.shields.io/badge/network-127.0.0.1%20only-22c55e?style=flat-square)](#privacy--security)

[Install](#-installation) • [Screenshots](#-screenshots) • [Features](#-features) • [Settings & Commands](#-settings--commands) • [Privacy](#-privacy--security)

</div>

> **Unofficial Community Extension Notice:** Quota Pet is an independent, open-source project created by **Vedesh S Khatri** and is **not** affiliated with, endorsed by, or supported by Google.

---

## 📸 Screenshots

### Status Bar & 4-Bucket Hover Tooltip
See your active account, lowest (or chosen) model group, and live reset countdown without hovering — or hover for all 4 buckets with local clock times.

<div align="center">
  <img src="media/screenshots/status-bar-tooltip.png" alt="Status Bar and 4-Bucket Tooltip" width="460" />
</div>

### Compact Explorer Views (`Pet` · `Ring` · `Text`)
Fits cleanly right below **Outline / Timeline** in the Explorer sidebar, or click **Full ↗** to open the full **Activity Bar** dashboard.

<table>
  <tr>
    <td align="center" width="33%">
      <strong>3D Pixel Town (Pet Mode)</strong><br/><br/>
      <img src="media/screenshots/explorer-pet-town.png" alt="Explorer Pixel Town" width="260" />
    </td>
    <td align="center" width="33%">
      <strong>Ring Mode</strong><br/><br/>
      <img src="media/screenshots/ring-mode.png" alt="Ring Mode" width="260" />
    </td>
    <td align="center" width="33%">
      <strong>Text Mode</strong><br/><br/>
      <img src="media/screenshots/text-mode.png" alt="Text Mode" width="260" />
    </td>
  </tr>
</table>

### Full Sidebar: Saved Accounts & Local Usage Log
Track your accounts with last-seen quota summaries, reorder them via drag-and-drop, and inspect estimated per-task file edits in the local Usage Log.

<div align="center">
  <img src="media/screenshots/accounts-usage-log.png" alt="Saved Accounts and Usage Log" width="380" />
</div>

---

## ✨ Features

- **Configurable Status Bar Monitor**
  - Choose what's displayed right in the status bar by clicking it or using the sidebar **Status bar:** pills:
    - **Auto (`lowest`)**: Automatically displays whichever model group has the lowest remaining quota.
    - **Both (`both`)**: Shows Gemini and Claude/GPT side-by-side (`Gem 80% (3h 32m) · C/G 7% (3h 45m)`).
    - **Gemini (`gemini`)** or **Claude/GPT (`claude`)**: Pin a single model group.
  - **Smart Reset Logic:** When a bucket is at `0%`, displays `back in ...`. If **both** the 5-hour and weekly buckets of a group are at `0%`, uses the **later** reset time (since the group remains unusable until both allow it).
  - **Zero-Waste Local Ticks:** Countdowns update every minute locally without extra language-server requests, and auto-refresh once a reset time passes.
  - **Recovery Notification:** Notifies once when an exhausted model group becomes usable again (`quotaPet.notifyOnRecovery`).

- **3D Pixel-Art Towns & Reactive Pets**
  - **3 Isometric Pixel Scenes:** `Farmland` (barn, cottage, cobblestone road), `Future` (cyber skyline, neon boulevard), and `Waterlands` (lighthouse, harbour cottages, wooden pier).
  - **3 Pixel Pets:** Add multiple `Sprout`, `Bot`, and `Owl` pets, name them, and watch them react to your quota:
    - `Happy` (`> 50%`) · `Tired` (`20–50%`) · `Asleep` (`< 20%`) · `Working` (quota actively dropping)
  - Respects your editor theme and `prefers-reduced-motion: reduce`.

- **Saved Accounts Tracker**
  - Remembers accounts seen in the IDE with their last-seen quota summary and timestamp.
  - Rename, remove, or drag-and-drop to reorder.
  - **Switch / + Add** warns if quota is actively dropping, then runs official `antigravity.signOut` so you can sign in via the Antigravity sidebar (no OAuth tokens are ever read or stored).

- **Local Usage Log *(Estimate)***
  - Records quota drops alongside workspace files edited between polls, stored locally with a **Clear** button. Clearly labeled **estimate** because quota is not billed per file.

---

## 🚀 Installation

### Option 1: VS Code Marketplace
Install directly from the **[VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=vedeshskhatri.quota-pet)** (`vedeshskhatri.quota-pet`).

### Option 2: Install `.vsix` in Antigravity IDE
1. Download the latest `quota-pet-*.vsix` (or build with `npm run package`).
2. Press `Ctrl+Shift+P` → **Extensions: Install from VSIX...**
3. Select the `.vsix` file.

---

## ⚙ Settings & Commands

<details>
<summary><strong>Click to expand all Settings</strong></summary>

| Setting | Default | Description |
| --- | --- | --- |
| `quotaPet.statusBarDisplay` | `"lowest"` | Status bar view: `"lowest"`, `"both"`, `"gemini"`, or `"claude"`. |
| `quotaPet.displayMode` | `"pet"` | View mode: `"pet"`, `"ring"`, or `"text"`. |
| `quotaPet.scene` | `"farmland"` | 3D pixel-art scene: `"farmland"`, `"future"`, or `"waterlands"`. |
| `quotaPet.petType` | `"sprout"` | Default pet kind when adding a pet (`"sprout"`, `"bot"`, `"owl"`). |
| `quotaPet.refreshIntervalSeconds` | `60` | Poll interval in seconds (minimum `30`). |
| `quotaPet.notifyOnRecovery` | `true` | Notify once when an exhausted model group becomes usable again. |

</details>

<details>
<summary><strong>Click to expand all Commands</strong></summary>

| Command | ID | Description |
| --- | --- | --- |
| `Quota Pet: Refresh Quota` | `quotaPet.refresh` | Manually poll the local Antigravity language server. |
| `Quota Pet: Choose Status Bar View` | `quotaPet.chooseStatusBarDisplay` | Refresh or switch between `Auto`, `Both`, `Gemini`, and `Claude/GPT`. |
| `Quota Pet: Add Pet` | `quotaPet.addPet` | Add and name a new pixel pet (`Sprout`, `Bot`, or `Owl`). |
| `Quota Pet: Clear Usage Log` | `quotaPet.clearUsageLog` | Clear the local estimated usage log. |

</details>

---

## 🔒 Privacy & Security

<details>
<summary><strong>How Quota Pet connects locally (zero telemetry, no credential access)</strong></summary>

- **Localhost only:** Reads quota exclusively from `http://127.0.0.1:<httpPort>` discovered via `%USERPROFILE%\.gemini\antigravity\daemon\hub_*.json` (skipping dead PIDs).
- **Zero telemetry:** No external network requests are ever made.
- **No credential tampering:** Does not read, extract, log, or modify `state.vscdb` or OAuth tokens. `csrfToken` is kept in memory only for localhost RPCs and is never logged or sent to the webview.
- **Unofficial endpoint notice:** Local language server RPCs (`RetrieveUserQuotaSummary`, `GetUserStatus`) are undocumented and may change in future Antigravity IDE updates. Use at your own risk.

</details>

---

## 🛠 Development & Testing

```powershell
npm install
npm test
npm run package
```

---

<div align="center">
  Created by <strong>Vedesh S Khatri</strong> · Released under the <a href="LICENSE">MIT License</a>
</div>

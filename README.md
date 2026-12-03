# Quota Pet

> **Unofficial Community Extension Notice:** Quota Pet is an independent, open-source community extension created by **Vedesh S Khatri** and is **not** affiliated with, endorsed by, or supported by Google.

**Quota Pet** is a live, local-only quota monitor for the **Antigravity IDE** (Windows). Track your Gemini and Claude/GPT 5-hour and weekly quotas right from the status bar, a compact **Explorer** pixel-art widget, and a full **Activity Bar** dashboard.

---

## Key Features

### 1. Configurable Status Bar Monitor
- Displays your active account label, quota percentage, and live reset countdown without hovering (e.g. `vedesh · Gemini 80% · resets in 3h 32m`, or `back in ...` when at `0%`).
- **Switch what's shown** by clicking the status bar item or using the sidebar **Status bar:** pills:
  - **Auto (`lowest`)**: Automatically shows whichever model group has the lowest remaining quota.
  - **Both (`both`)**: Shows both groups side by side (`Gem 80% (3h 32m) · C/G 7% (3h 45m)`).
  - **Gemini (`gemini`)**: Always displays Gemini quota.
  - **Claude/GPT (`claude`)**: Always displays Claude/GPT quota.
- **Hover Tooltip:** Shows all 4 buckets (`Gemini 5-hour`, `Gemini Weekly`, `Claude/GPT 5-hour`, `Claude/GPT Weekly`) with remaining percentage, countdown, and local clock time (`Today 9:22 PM`, `Thu 10 Dec, 4:22 PM`).
- **Smart Reset & Recovery:**
  - If both the 5-hour and weekly buckets of a group are at `0%`, displays the **later** reset time (since the group remains unusable until both allow it).
  - Countdowns tick every minute locally without extra server calls and auto-refresh once a reset time passes.
  - Sends a one-time notification when an exhausted group becomes usable again (`quotaPet.notifyOnRecovery`).

### 2. Compact Explorer Box + Full Activity Bar Dashboard
- **Explorer (`Quota Pet` under Timeline):** Designed to fit cleanly in a small panel without clutter:
  - **Pet:** Full-bleed **3D isometric pixel-art town** (`Farmland`, `Future`, `Waterlands`) with floating scene & pet controls.
  - **Ring:** All 4 quota rings together in a compact **2×2 grid**.
  - **Text:** All 4 progress bars and countdowns together in a compact **2×2 grid**.
  - Click **Full ↗** anytime to jump to the full **Activity Bar** dashboard.
- **Activity Bar (`Quota Pet`):** Full breakdown of all 4 buckets, pet manager (add, rename, remove `Sprout`, `Bot`, and `Owl`), status bar view selector, saved accounts tracker, and usage log.

### 3. Pixel-Art Pets & 3D Towns
- **3 Scenes:** `Farmland` (barn, cottage, cobblestone road), `Future` (cyber skyline, neon boulevard), and `Waterlands` (lighthouse, harbour cottages, wooden pier).
- **3 Pets:** `Sprout`, `Bot`, and `Owl` — add multiple pets, name them, and watch them react to your lowest quota (`Happy >50%`, `Tired 20–50%`, `Asleep <20%`, `Working` while quota drops).
- Respects your editor theme and `prefers-reduced-motion: reduce`.

### 4. Saved Accounts Tracker
- Tracks accounts you've used in the IDE with their last-seen quota summary and timestamp.
- Supports custom rename, remove, and drag-and-drop reordering.
- Clicking **Switch** / **+ Add / Switch** warns if quota is actively dropping, then runs official `antigravity.signOut` so you can sign in with another account via the Antigravity sidebar (no OAuth tokens are ever read or stored).

### 5. Local Usage Log *(Estimate)*
- Records quota drops alongside workspace files edited between polls, stored locally with a **Clear** button. Clearly marked **estimate** because quota is not billed per file.

---

## Privacy & Security

- **Localhost only:** Reads quota exclusively from `http://127.0.0.1:<httpPort>` (discovered from `%USERPROFILE%\.gemini\antigravity\daemon\hub_*.json`, skipping dead PIDs).
- **Zero telemetry:** No external network requests are made.
- **No credential tampering:** Does not read, extract, log, or modify `state.vscdb` or OAuth tokens. `csrfToken` is held in memory only for localhost RPCs and is never logged or passed to the webview.
- **Unofficial endpoint notice:** The local language server RPC (`RetrieveUserQuotaSummary`, `GetUserStatus`) is undocumented and may change in future Antigravity IDE updates. Use at your own risk.

---

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `quotaPet.statusBarDisplay` | `"lowest"` | Status bar view: `"lowest"`, `"both"`, `"gemini"`, or `"claude"`. |
| `quotaPet.displayMode` | `"pet"` | View mode: `"pet"`, `"ring"`, or `"text"`. |
| `quotaPet.scene` | `"farmland"` | 3D pixel-art scene: `"farmland"`, `"future"`, or `"waterlands"`. |
| `quotaPet.petType` | `"sprout"` | Default pet kind when adding a pet (`"sprout"`, `"bot"`, `"owl"`). |
| `quotaPet.refreshIntervalSeconds` | `60` | Poll interval in seconds (minimum `30`). |
| `quotaPet.notifyOnRecovery` | `true` | Notify once when an exhausted model group becomes usable again. |

## Commands

- `Quota Pet: Refresh Quota` (`quotaPet.refresh`)
- `Quota Pet: Choose Status Bar View` (`quotaPet.chooseStatusBarDisplay`)
- `Quota Pet: Add Pet` (`quotaPet.addPet`)
- `Quota Pet: Clear Usage Log` (`quotaPet.clearUsageLog`)

---

## Development & Packaging

```powershell
npm install
npm test
npm run package
```

Install the generated `.vsix` in Antigravity IDE via `Ctrl+Shift+P` → **Extensions: Install from VSIX...**.

---

Created by **Vedesh S Khatri** · Released under the MIT License.

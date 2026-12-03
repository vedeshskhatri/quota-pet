# Phase 0 Feasibility Report — Antigravity Account Switcher & Quota Pet

**Date:** 2026-12-03  
**Platform:** Windows (x64)  
**Workspace:** `c:\Users\Vedesh\Desktop\Antigravity-Switch`

> **Verification Legend:**
> - **Tested:** Directly executed or observed in live process output / HTTP response / file on this machine.
> - **Inferred:** Deduced from reading bundled IDE JS/config or file layout; not yet executed end-to-end.

---

## 1. Antigravity IDE & Tooling Versions

- **[Tested]** **Antigravity IDE:** `1.107.0` (`Electron 39.2.3`, `Win64`)
  - Executable: `C:\Users\Vedesh\AppData\Local\Programs\Antigravity IDE\Antigravity IDE.exe`
  - User Data Dir: `C:\Users\Vedesh\AppData\Roaming\Antigravity IDE`
  - Data Folder: `%USERPROFILE%\.antigravity-ide`
- **[Tested]** **Local Language Server (`agy.exe`):** `lsVersion 2.37.0`
  - Executable: `C:\Users\Vedesh\.gemini\bin\agy.exe`
  - Running with: `--hub --hub-port=<port> --app_data_dir=antigravity --add-dir=<workspace>`
- **[Tested]** **Dev Tooling:** Node.js `v24.11.0`, npm `10.9.4`, Git `2.51.1.windows.1`

---

## 2. Internal Commands (Found in Built-in `agy` Extension & Workbench)

Found in `resources\app\extensions\agy\package.json`, `extensions\agy\dist\extension.js`, `extensions\agy\vscode\extension.js`, and `resources\app\out\vs\workbench\workbench.desktop.main.js`.

### Auth & Account Commands
- **[Inferred — not yet executed]** `antigravity.signIn` — Focuses the Antigravity panel (`antigravity.panel.focus`).
- **[Inferred — not yet executed]** `antigravity.signOut` — Calls `b.signOut()`.
- **[Inferred — not yet executed]** `antigravity.internal.getAuthStatus` — Calls `I.getAuthStatus()` on the language server.
- **[Inferred — not yet executed]** `antigravity.internal.loginWithRedirect` — Calls `I.login()` on the language server.
- **[Inferred — not yet executed]** `antigravity.internal.logout` — Calls `I.logout()` (`AuthLogout`) on the language server.
- **[Inferred — not yet executed]** `antigravity.handleAuthRefresh` — Fired by `workbench.contrib.oauth` when `uss-oauth` `accessToken` changes.

### UI, Settings & Conversation Commands
- **[Inferred — not yet executed]** `antigravity.statusMenu`, `antigravity.openSettings`, `antigravity.openTelemetrySettings`, `antigravity.getUserSettings`, `antigravity.setUserSettings`, `antigravity.panel.focus`, `antigravity.toggleChatFocus`, `antigravity.startNewConversation`, `antigravity.resetConversationState`.

---

## 3. Where the Active Login Is Stored (Names & Locations Only)

> **Security note:** Only key names and file paths are listed here; no token values were read or logged.

1. **[Tested (keys/lengths observed)]** **Primary IDE Storage (`state.vscdb`):**  
   `C:\Users\Vedesh\AppData\Roaming\Antigravity IDE\User\globalStorage\state.vscdb` (SQLite `ItemTable`)
   - `antigravityUnifiedStateSync.oauthToken` — `uss-oauth` topic (base64-encoded protobuf)
   - `antigravityUnifiedStateSync.userStatus` — `uss-userStatus` topic (base64-encoded protobuf)
   - `antigravityUnifiedStateSync.modelCredits` — `uss-modelCredits` topic (base64-encoded protobuf)
   - `antigravity.profileUrl` — Profile avatar URL
   - `google.google-antigravity` — Extension global state
   - `secret://{"extensionId":"google.google-antigravity","key":"antigravity.authSync"}` — VS Code `SecretStorage` encrypted entry

2. **[Tested (keys observed)]** **Local Daemon Discovery (`hub_<port>.json`):**  
   `%USERPROFILE%\.gemini\antigravity\daemon\hub_<httpPort>.json`  
   Contains `pid`, `httpsPort`, `httpPort`, `lsVersion`, and `csrfToken` for the running `agy.exe` language server instance.

3. **[Tested (files/target observed)]** **Legacy / CLI Credential Files (on disk, not primary `uss-oauth`):**
   - `%USERPROFILE%\.gemini\oauth_creds.json`
   - `%USERPROFILE%\.gemini\google_accounts.json`
   - Windows Credential Manager target: `LegacyGeneric:target=gemini:antigravity`

---

## 4. How the Local Language Server Exposes Quota

The local `agy.exe` daemon listens on `http://127.0.0.1:<httpPort>` (discovered from `hub_<port>.json`). Requests use Connect/JSON POST with headers `Content-Type: application/json`, `Connect-Protocol-Version: 1`, and `x-codeium-csrf-token: <csrfToken>`.

1. **[Tested — HTTP 200]** **`POST /exa.language_server_pb.LanguageServerService/RetrieveUserQuotaSummary`**
   - Returned `response.groups[]` with all four quota buckets verified across accounts:
     - Group `"Gemini Models"`:
       - `bucketId`: `"gemini-5h"`, `window`: `"5h"`, `remainingFraction` (`0.0`–`1.0`), `resetTime` (ISO-8601 UTC)
       - `bucketId`: `"gemini-weekly"`, `window`: `"weekly"`, `remainingFraction` (`0.0`–`1.0`), `resetTime` (ISO-8601 UTC)
     - Group `"Claude and GPT models"` (verified on second account):
       - `bucketId`: `"3p-5h"`, `window`: `"5h"`, `remainingFraction` (`0.0`–`1.0`), `resetTime` (ISO-8601 UTC)
       - `bucketId`: `"3p-weekly"`, `window`: `"weekly"`, `remainingFraction` (`0.0`–`1.0`), `resetTime` (ISO-8601 UTC)
   - **[Tested]** **Token counts:** Not exposed. Only `remainingFraction` (percentage) and `resetTime` are returned.

2. **[Tested — HTTP 200]** **`POST /exa.language_server_pb.LanguageServerService/GetUserStatus`**
   - Returned `userStatus.name`, `userStatus.email`, `userStatus.userTier`, `userStatus.planStatus` (`availablePromptCredits`, `availableFlowCredits`), and `userStatus.cascadeModelConfigData.clientModelConfigs[]` (per-model `label`, `modelId`, `quotaInfo`).

---

## 5. Live Switching & Conversation Continuity

- **[Inferred from `oauthLifecycle.js`]** **Editing `state.vscdb` directly does NOT work live:** `oauthLifecycle.js` (`resources\app\out\main.js`) reads `antigravityUnifiedStateSync.oauthToken` from `state.vscdb` once at startup (`initialize`) and overwrites it on `persist`.
- **[Inferred from `extensionHostProcess.js`]** **Proposed API (`vscode.antigravityUnifiedStateSync.OAuthPreferences.setOAuthTokenInfo`):** Requires the `antigravityUnifiedStateSync` proposed API, which is not available to standard Open VSX extensions without `--enable-proposed-api`.
- **[Tested — Phase 0.5]** **Official `signOut` + `signIn` test results:**
  1. Sign out worked: **yes**
  2. Sign in opened the browser by itself: **yes**
  3. Window reloaded at any point: **yes**
  4. Same conversation remembered earlier context on account 2: **yes**
- **[Decision]** Because the window reloaded during the sign-out/sign-in flow, **account switching is dropped** per the Phase 0.5 decision rule. The extension will target **quota monitoring only** (status bar + pet/ring/text sidebar + optional local usage log), without touching logins or credentials.

---

## 6. Antigravity Terms & FAQ Review

- **Prohibited / High Risk:** Google's Antigravity Terms & Section 6 FAQ prohibit extracting or replaying Antigravity OAuth login tokens in third-party software/shims, and prohibit pooling/sharing subscriptions or using Antigravity as a model proxy. Violations can trigger a product-level Antigravity suspension (`403 PERMISSION_DENIED`), isolated from broader Google Account services (Gmail, Drive, etc.).
- **Localhost quota reading:** Not explicitly endorsed in the Terms/FAQ; querying `127.0.0.1` `RetrieveUserQuotaSummary` / `GetUserStatus` is a local-only read of the running language server, but carries no official API stability guarantee.

---

## 7. Backup & Restore Commands (Run Only With Antigravity Fully Closed)

> **Important:** Close **all** Antigravity IDE windows and ensure no `Antigravity IDE.exe` / `agy.exe` processes are running before backing up or restoring `state.vscdb` or `conversations`.

Backup:
```powershell
Copy-Item "$env:APPDATA\Antigravity IDE\User\globalStorage\state.vscdb" "$env:APPDATA\Antigravity IDE\User\globalStorage\state.vscdb.bak"
Copy-Item "$env:USERPROFILE\.gemini\antigravity\conversations" "$env:USERPROFILE\.gemini\antigravity\conversations.bak" -Recurse
```

Restore:
```powershell
Copy-Item "$env:APPDATA\Antigravity IDE\User\globalStorage\state.vscdb.bak" "$env:APPDATA\Antigravity IDE\User\globalStorage\state.vscdb" -Force
Remove-Item "$env:USERPROFILE\.gemini\antigravity\conversations" -Recurse -Force
Copy-Item "$env:USERPROFILE\.gemini\antigravity\conversations.bak" "$env:USERPROFILE\.gemini\antigravity\conversations" -Recurse
```

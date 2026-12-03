# Changelog

## 1.2.5
- Updated **Switch / + Add** to only run `antigravity.signOut` (no automatic browser popup) so you can sign in directly via the Antigravity sidebar.
- Added `Created by Vedesh S Khatri` watermark in the full sidebar footer.
- Updated `media/icon.png` and `media/icon.svg` with a matching quota-ring + pixel-Sprout logo, and expanded `README.md`.

## 1.2.4
- Redesigned the **Explorer** box (`quotaPet.explorerView`) into a clean compact view: **Pet** mode fills the box with the 3D pixel town, **Ring** mode shows all 4 rings in a 2×2 grid, and **Text** mode shows all 4 bars in a 2×2 grid, with a **Full ↗** button to open the full Activity Bar dashboard.
- Upgraded `Farmland`, `Future`, and `Waterlands` scenes to 3D-shaded isometric pixel-art towns with ground shadows under pets.

## 1.2.3
- Added configurable **Status Bar View** (`Auto`, `Both`, `Gemini`, `Claude`) via `quotaPet.statusBarDisplay`, the sidebar **Status bar:** pill bar, and clicking the status bar item (which now opens a QuickPick to refresh or switch what the status bar displays).

## 1.2.2
- Fixed **+ Add / Switch** account flow to trigger `antigravity.internal.loginWithRedirect` after `antigravity.signOut` (with fallback to `antigravity.signIn`) so the browser sign-in prompt opens automatically, followed by an automatic quota refresh.

## 1.2.1
- Fixed multi-hub daemon discovery so dead/stale `hub_*.json` processes are skipped and the currently active account is always displayed.

## 1.2.0
- Added **Quota Pet** directly inside the **Explorer** sidebar (under Outline/Timeline, just like VS Code Pets) as well as the Activity Bar.
- Added pixel-art habitat scenes (`Farmland`, `Future`, `Waterlands`) and pixel-art pets (`Sprout`, `Bot`, `Owl`) with add, rename, and remove support.

## 1.1.0
- Fixed sidebar webview button interactivity using single-load `postMessage` rendering and instant state updates.
- Added **Accounts** list in the sidebar tracking saved accounts with last-seen quota & timestamp, custom rename, remove, drag-and-drop reorder, active-task warning, and **Switch / + Add** using the official `antigravity.signOut` + `antigravity.signIn` browser flow (no tokens stored).

## 1.0.0
- Added Phase 4 local **Usage Log (estimate)** recording quota drops and workspace files touched between polls, with a **Clear** button and `quotaPet.clearUsageLog` command.
- Added 128x128 PNG extension icon (`media/icon.png`), MIT `LICENSE`, `README.md` with unofficial & account-risk notice, and storage unit tests.

## 0.2.0
- Added Activity Bar sidebar webview with `Pet`, `Ring`, and `Text` display modes.
- Added 3 original SVG pets (`Sprout`, `Bot`, `Owl`) with `happy`, `tired`, `asleep`, and `working` states, theme-aware styling, and `prefers-reduced-motion` support.

## 0.1.0
- Initial status bar quota monitor reading `RetrieveUserQuotaSummary` and `GetUserStatus` from the local Antigravity language server.
- Added 4-bucket tooltip with local clock times, "both buckets empty" later-reset logic, 1-minute local countdown ticks, recovery notifications, and unit tests.

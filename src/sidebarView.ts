import * as crypto from 'node:crypto';
import * as vscode from 'vscode';
import { renderPixelPetSvg, renderPixelSceneBg } from './petWorld';
import {
  BucketDisplayItem,
  DisplayMode,
  PetKind,
  PetMood,
  SavedAccount,
  SceneKind,
  SidebarViewModel,
  StatusBarDisplay,
  UsageLogEntry,
} from './types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBucketColor(percent: number | null): string {
  if (percent === null) {
    return 'var(--vscode-descriptionForeground)';
  }
  if (percent > 50) {
    return 'var(--vscode-charts-green, #388a34)';
  }
  if (percent >= 20) {
    return 'var(--vscode-charts-yellow, #cca700)';
  }
  return 'var(--vscode-charts-red, #e51400)';
}

function moodDescription(mood: PetMood): string {
  switch (mood) {
    case 'happy':
      return 'Happy (>50%)';
    case 'tired':
      return 'Tired (20–50%)';
    case 'asleep':
      return 'Asleep (<20%)';
    case 'working':
      return 'Working (quota dropping)';
  }
}

function shortBucketTitle(label: string): string {
  return label
    .replace('Gemini 5-hour', 'Gem 5h')
    .replace('Gemini Weekly', 'Gem Wk')
    .replace('Claude/GPT 5-hour', 'C/G 5h')
    .replace('Claude/GPT Weekly', 'C/G Wk');
}

function renderCompactRingCard(item: BucketDisplayItem): string {
  const pct = item.percent ?? 0;
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = item.available ? circumference * (1 - pct / 100) : circumference;
  const color = getBucketColor(item.percent);

  return `
    <div class="compact-card">
      <div class="ring-wrap compact-ring-wrap">
        <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true">
          <circle cx="24" cy="24" r="${radius}" fill="none" stroke="var(--vscode-panel-border)" stroke-width="4.5" opacity="0.45" />
          <circle
            cx="24" cy="24" r="${radius}" fill="none"
            stroke="${color}" stroke-width="4.5" stroke-linecap="round"
            stroke-dasharray="${circumference.toFixed(2)}"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
            transform="rotate(-90 24 24)"
          />
        </svg>
        <span class="ring-pct compact-ring-pct">${item.available ? `${pct}%` : 'N/A'}</span>
      </div>
      <div class="compact-title">${escapeHtml(shortBucketTitle(item.label))}</div>
      <div class="compact-sub">${item.available ? escapeHtml(item.countdown) : 'N/A'}</div>
    </div>
  `;
}

function renderCompactTextCard(item: BucketDisplayItem): string {
  const pct = item.percent ?? 0;
  const color = getBucketColor(item.percent);

  return `
    <div class="compact-text-card">
      <div class="compact-text-head">
        <span class="compact-title">${escapeHtml(shortBucketTitle(item.label))}</span>
        <span class="compact-pct" style="color: ${color}">${item.available ? `${pct}%` : 'N/A'}</span>
      </div>
      <div class="bar-track compact-bar" aria-hidden="true">
        <div class="bar-fill" style="width: ${item.available ? pct : 0}%; background: ${color};"></div>
      </div>
      <div class="compact-sub">${item.available ? `${escapeHtml(item.verb)} ${escapeHtml(item.countdown)}` : 'Not enabled'}</div>
    </div>
  `;
}

function renderRingCard(item: BucketDisplayItem): string {
  const pct = item.percent ?? 0;
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = item.available ? circumference * (1 - pct / 100) : circumference;
  const color = getBucketColor(item.percent);

  return `
    <div class="ring-card">
      <div class="ring-wrap">
        <svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
          <circle cx="30" cy="30" r="${radius}" fill="none" stroke="var(--vscode-panel-border)" stroke-width="5" opacity="0.45" />
          <circle
            cx="30" cy="30" r="${radius}" fill="none"
            stroke="${color}" stroke-width="5" stroke-linecap="round"
            stroke-dasharray="${circumference.toFixed(2)}"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
            transform="rotate(-90 30 30)"
          />
        </svg>
        <span class="ring-pct">${item.available ? `${pct}%` : 'N/A'}</span>
      </div>
      <div class="ring-meta">
        <div class="bucket-title">${escapeHtml(item.label)}</div>
        ${
          item.available
            ? `<div class="bucket-reset">${escapeHtml(item.verb)} <strong>${escapeHtml(item.countdown)}</strong></div>
               <div class="bucket-clock">${escapeHtml(item.clockTime)}</div>`
            : `<div class="bucket-clock">Not enabled</div>`
        }
      </div>
    </div>
  `;
}

function renderBucketRow(item: BucketDisplayItem): string {
  const pct = item.percent ?? 0;
  const color = getBucketColor(item.percent);

  return `
    <div class="bucket-row">
      <div class="bucket-head">
        <span class="bucket-title">${escapeHtml(item.label)}</span>
        <span class="bucket-pct" style="color: ${color}">${item.available ? `${pct}%` : 'N/A'}</span>
      </div>
      <div class="bar-track" aria-hidden="true">
        <div class="bar-fill" style="width: ${item.available ? pct : 0}%; background: ${color};"></div>
      </div>
      <div class="bucket-sub">
        ${
          item.available
            ? `<span>${escapeHtml(item.verb)} <strong>${escapeHtml(item.countdown)}</strong></span>
               <span>${escapeHtml(item.clockTime)}</span>`
            : `<span>Not enabled on this account</span>`
        }
      </div>
    </div>
  `;
}

function renderAccountsSection(accounts: SavedAccount[], activeAccountId: string | null): string {
  const rows =
    accounts.length === 0
      ? '<div class="log-empty">No accounts tracked yet.</div>'
      : accounts
          .map((acc) => {
            const isActive = activeAccountId !== null && acc.id === activeAccountId;
            const seenText = acc.lastSeenAt
              ? new Date(acc.lastSeenAt).toLocaleString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : null;
            const meta = isActive
              ? 'Active in IDE'
              : [acc.lastSummary, seenText ? `seen ${seenText}` : null].filter(Boolean).join(' · ') || 'Inactive';

            return `
              <div class="acc-row ${isActive ? 'active' : ''}" draggable="true" data-account-id="${escapeHtml(acc.id)}">
                <div class="acc-main">
                  <div class="acc-title-line">
                    <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
                    <span class="acc-label">${escapeHtml(acc.label)}</span>
                    ${isActive ? '<span class="active-badge">Active</span>' : ''}
                  </div>
                  ${acc.email && acc.email !== acc.label ? `<div class="acc-email">${escapeHtml(acc.email)}</div>` : ''}
                  <div class="acc-meta">${escapeHtml(meta)}</div>
                </div>
                <div class="acc-actions">
                  ${
                    isActive
                      ? ''
                      : `<button type="button" class="pill small active" data-action="switchAccount" data-value="${escapeHtml(acc.id)}" title="Sign out and open official browser sign-in">Switch</button>`
                  }
                  <button type="button" class="icon-btn" data-action="renameAccount" data-value="${escapeHtml(acc.id)}" title="Rename">✎</button>
                  <button type="button" class="icon-btn" data-action="removeAccount" data-value="${escapeHtml(acc.id)}" title="Remove">×</button>
                </div>
              </div>
            `;
          })
          .join('');

  return `
    <div class="log-section">
      <div class="log-header">
        <span class="log-title">Accounts</span>
        <button type="button" class="refresh-btn" data-action="addAccount">+ Add / Switch</button>
      </div>
      <div class="log-note">Switch signs out so you can sign in via the Antigravity sidebar.</div>
      <div class="log-list">${rows}</div>
    </div>
  `;
}

function renderUsageLog(entries: UsageLogEntry[]): string {
  const rows =
    entries.length === 0
      ? '<div class="log-empty">No quota drops recorded yet.</div>'
      : entries
          .slice(0, 15)
          .map((entry) => {
            const time = new Date(entry.timestamp).toLocaleTimeString(undefined, {
              hour: 'numeric',
              minute: '2-digit',
            });
            const deltas = entry.deltas
              .map((d) => `${escapeHtml(d.bucketLabel)} -${d.dropPercent}%`)
              .join(', ');
            const files =
              entry.files.length > 0
                ? `<div class="log-files">${entry.files.map(escapeHtml).join(', ')}</div>`
                : '<div class="log-files">No workspace file edits tracked</div>';
            return `
              <div class="log-entry">
                <div class="log-top">
                  <span class="log-deltas">${deltas}</span>
                  <span class="log-time">${escapeHtml(time)}</span>
                </div>
                ${files}
              </div>
            `;
          })
          .join('');

  return `
    <div class="log-section">
      <div class="log-header">
        <div>
          <span class="log-title">Usage Log</span>
          <span class="estimate-pill">estimate</span>
        </div>
        <button type="button" class="refresh-btn" data-action="clearUsageLog">Clear</button>
      </div>
      <div class="log-note">Quota is not billed per file; file list is an estimate of edits between polls.</div>
      <div class="log-list">${rows}</div>
    </div>
  `;
}

function renderBodyContent(model: SidebarViewModel, compact: boolean): string {
  const modes: Array<{ id: DisplayMode; label: string }> = [
    { id: 'pet', label: 'Pet' },
    { id: 'ring', label: 'Ring' },
    { id: 'text', label: 'Text' },
  ];
  const scenes: Array<{ id: SceneKind; label: string }> = [
    { id: 'farmland', label: 'Farmland' },
    { id: 'future', label: 'Future' },
    { id: 'waterlands', label: 'Waterlands' },
  ];

  const scenePills = scenes
    .map(
      (s) =>
        `<button type="button" class="pill small ${model.scene === s.id ? 'active' : ''}" data-action="setScene" data-value="${s.id}">${s.label}</button>`
    )
    .join('');

  const roamingPets = model.pets
    .map((pet, idx) => {
      const leftPct = 10 + ((idx * 23) % 72);
      const delaySec = ((idx * 1.3) % 4).toFixed(1);
      const roamClass = model.petMood === 'asleep' ? 'roam-sleep' : 'roam-walk';
      return `
        <div class="pixel-actor ${roamClass}" style="left: ${leftPct}%; animation-delay: -${delaySec}s;" title="${escapeHtml(pet.name)} (${escapeHtml(pet.kind)})">
          <span class="pet-tag">${escapeHtml(pet.name)}</span>
          ${renderPixelPetSvg(pet.kind, model.petMood)}
          <span class="pet-shadow" aria-hidden="true"></span>
        </div>
      `;
    })
    .join('');

  const petChips = model.pets
    .map(
      (pet) => `
        <span class="pet-chip">
          <span>${escapeHtml(pet.name)}</span>
          <button type="button" class="icon-btn" data-action="renamePet" data-value="${escapeHtml(pet.id)}" title="Rename pet">✎</button>
          ${
            model.pets.length > 1
              ? `<button type="button" class="icon-btn" data-action="removePet" data-value="${escapeHtml(pet.id)}" title="Remove pet">×</button>`
              : ''
          }
        </span>
      `
    )
    .join('');

  const heroSection =
    model.displayMode === 'pet'
      ? `<div class="pet-stage">
          <div class="habitat-toolbar">
            <div class="pet-picker">${scenePills}</div>
            <button type="button" class="pill small" data-action="addPet">+ Pet</button>
          </div>
          <div class="pixel-world">
            ${renderPixelSceneBg(model.scene)}
            <div class="pixel-actors">${roamingPets}</div>
          </div>
          <div class="mood-badge">${escapeHtml(moodDescription(model.petMood))}</div>
          <div class="pet-chips">${petChips}</div>
        </div>`
      : '';

  const modePills = modes
    .map(
      (m) =>
        `<button type="button" class="pill ${model.displayMode === m.id ? 'active' : ''}" data-action="setMode" data-value="${m.id}">${m.label}</button>`
    )
    .join('');

  if (compact) {
    const compactStatusPill =
      model.lowestGroupLabel && model.lowestPercent !== null
        ? `<span class="world-status-pill">${escapeHtml(model.lowestGroupLabel)} ${model.lowestPercent}%</span>`
        : '';

    let compactMain = '';
    if (model.displayMode === 'pet') {
      compactMain = `
        <div class="compact-world-box">
          <div class="compact-world-overlay">
            <div class="pet-picker">${scenePills}</div>
            <div class="compact-overlay-right">
              ${compactStatusPill}
              <button type="button" class="pill small overlay-btn" data-action="addPet">+ Pet</button>
            </div>
          </div>
          <div class="pixel-world compact-world">
            ${renderPixelSceneBg(model.scene)}
            <div class="pixel-actors">${roamingPets}</div>
          </div>
        </div>
      `;
    } else if (model.displayMode === 'ring') {
      compactMain = `<div class="compact-grid">${model.buckets.map(renderCompactRingCard).join('')}</div>`;
    } else {
      compactMain = `<div class="compact-grid">${model.buckets.map(renderCompactTextCard).join('')}</div>`;
    }

    return `
      <div class="topbar compact-topbar">
        <div class="pill-group">${modePills}</div>
        <div class="pill-group">
          <button type="button" class="refresh-btn" data-action="openFullView" title="Open full Quota Pet sidebar">Full ↗</button>
          <button type="button" class="refresh-btn" data-action="refresh" title="Refresh quota">↻</button>
        </div>
      </div>
      ${compactMain}
    `;
  }

  const statusBarModes: Array<{ id: StatusBarDisplay; label: string }> = [
    { id: 'lowest', label: 'Auto' },
    { id: 'both', label: 'Both' },
    { id: 'gemini', label: 'Gemini' },
    { id: 'claude', label: 'Claude' },
  ];
  const statusBarPills = statusBarModes
    .map(
      (m) =>
        `<button type="button" class="pill small ${model.statusBarDisplay === m.id ? 'active' : ''}" data-action="setStatusBarDisplay" data-value="${m.id}">${m.label}</button>`
    )
    .join('');

  const bucketsSection =
    model.displayMode === 'ring'
      ? `<div class="ring-grid">${model.buckets.map(renderRingCard).join('')}</div>`
      : `<div class="bucket-list">${model.buckets.map(renderBucketRow).join('')}</div>`;

  const accountLine = model.accountLabel
    ? `<div class="account-line">${escapeHtml(model.accountLabel)}${model.planName ? ` · ${escapeHtml(model.planName)}` : ''}</div>`
    : '';

  const footerClass = model.isStale ? 'footer stale' : 'footer';

  return `
    <div class="topbar">
      <div class="pill-group">${modePills}</div>
      <button type="button" class="refresh-btn" data-action="refresh">Refresh</button>
    </div>
    <div class="statusbar-row">
      <span class="statusbar-label">Status bar:</span>
      <div class="pill-group">${statusBarPills}</div>
    </div>
    ${accountLine}
    ${heroSection}
    ${bucketsSection}
    <div class="${footerClass}">${escapeHtml(model.lastUpdatedText)}</div>
    ${renderAccountsSection(model.accounts, model.activeAccountId)}
    ${renderUsageLog(model.usageLog)}
    <div class="watermark">Created by Vedesh S Khatri</div>
  `;
}

export interface SidebarCallbacks {
  onRefresh: () => void;
  onOpenFullView: () => void;
  onClearLog: () => void;
  onModeChanged: (mode: DisplayMode) => void;
  onStatusBarDisplayChanged: (display: StatusBarDisplay) => void;
  onPetChanged: (pet: PetKind) => void;
  onSceneChanged: (scene: SceneKind) => void;
  onAddPet: () => void;
  onRenamePet: (id: string) => void;
  onRemovePet: (id: string) => void;
  onAddOrSwitchAccount: (targetId?: string) => void;
  onRenameAccount: (id: string) => void;
  onRemoveAccount: (id: string) => void;
  onReorderAccount: (fromId: string, toId: string) => void;
}

export class QuotaSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'quotaPet.sidebarView';
  private view: vscode.WebviewView | undefined;
  private latestModel: SidebarViewModel | null = null;
  private readonly compact: boolean;

  constructor(private readonly callbacks: SidebarCallbacks, options?: { compact?: boolean }) {
    this.compact = Boolean(options?.compact);
  }

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
    };

    webviewView.webview.onDidReceiveMessage((msg: unknown) => {
      if (!msg || typeof msg !== 'object') {
        return;
      }
      const data = msg as { type?: unknown; value?: unknown; fromId?: unknown; toId?: unknown };
      if (data.type === 'refresh') {
        this.callbacks.onRefresh();
      } else if (data.type === 'openFullView') {
        this.callbacks.onOpenFullView();
      } else if (data.type === 'clearUsageLog') {
        this.callbacks.onClearLog();
      } else if (
        data.type === 'setMode' &&
        (data.value === 'pet' || data.value === 'ring' || data.value === 'text')
      ) {
        this.callbacks.onModeChanged(data.value);
      } else if (
        data.type === 'setStatusBarDisplay' &&
        (data.value === 'lowest' || data.value === 'both' || data.value === 'gemini' || data.value === 'claude')
      ) {
        this.callbacks.onStatusBarDisplayChanged(data.value);
      } else if (
        data.type === 'setPet' &&
        (data.value === 'sprout' || data.value === 'bot' || data.value === 'owl')
      ) {
        this.callbacks.onPetChanged(data.value);
      } else if (
        data.type === 'setScene' &&
        (data.value === 'farmland' || data.value === 'future' || data.value === 'waterlands')
      ) {
        this.callbacks.onSceneChanged(data.value);
      } else if (data.type === 'addPet') {
        this.callbacks.onAddPet();
      } else if (data.type === 'renamePet' && typeof data.value === 'string') {
        this.callbacks.onRenamePet(data.value);
      } else if (data.type === 'removePet' && typeof data.value === 'string') {
        this.callbacks.onRemovePet(data.value);
      } else if (data.type === 'addAccount') {
        this.callbacks.onAddOrSwitchAccount();
      } else if (data.type === 'switchAccount' && typeof data.value === 'string') {
        this.callbacks.onAddOrSwitchAccount(data.value);
      } else if (data.type === 'renameAccount' && typeof data.value === 'string') {
        this.callbacks.onRenameAccount(data.value);
      } else if (data.type === 'removeAccount' && typeof data.value === 'string') {
        this.callbacks.onRemoveAccount(data.value);
      } else if (
        data.type === 'reorderAccount' &&
        typeof data.fromId === 'string' &&
        typeof data.toId === 'string'
      ) {
        this.callbacks.onReorderAccount(data.fromId, data.toId);
      }
    });

    webviewView.webview.html = this.buildShellHtml(this.latestModel);
  }

  update(model: SidebarViewModel): void {
    this.latestModel = model;
    if (!this.view) {
      return;
    }
    void this.view.webview.postMessage({
      type: 'render',
      html: renderBodyContent(model, this.compact),
    });
  }

  private buildShellHtml(initialModel: SidebarViewModel | null): string {
    const nonce = crypto.randomBytes(16).toString('hex');
    const initialBody = initialModel
      ? renderBodyContent(initialModel, this.compact)
      : '<div class="log-empty">Loading...</div>';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <title>Quota Pet</title>
  <style>
    :root {
      color-scheme: light dark;
    }
    body {
      margin: 0;
      padding: 12px;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background, var(--vscode-editor-background));
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }
    .statusbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 8px;
    }
    .statusbar-label {
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
    }
    .pill-group, .pet-picker {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .pill {
      border: 1px solid var(--vscode-panel-border, transparent);
      background: transparent;
      color: var(--vscode-foreground);
      padding: 3px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 11px;
    }
    .pill:hover {
      background: var(--vscode-list-hoverBackground);
    }
    .pill.active {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border-color: transparent;
    }
    .pill.small {
      font-size: 10.5px;
      padding: 2px 7px;
    }
    .refresh-btn {
      border: 1px solid var(--vscode-panel-border, transparent);
      background: var(--vscode-button-secondaryBackground, transparent);
      color: var(--vscode-button-secondaryForeground, var(--vscode-foreground));
      padding: 3px 8px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 11px;
    }
    .refresh-btn:hover {
      background: var(--vscode-button-secondaryHoverBackground, var(--vscode-list-hoverBackground));
    }
    .account-line {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 8px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pet-stage {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      padding: 8px;
      margin-bottom: 12px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 8px;
      background: var(--vscode-editor-background);
      gap: 6px;
    }
    .habitat-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .pixel-world {
      position: relative;
      width: 100%;
      height: 124px;
      border-radius: 6px;
      overflow: hidden;
      border: 1px solid var(--vscode-panel-border);
      image-rendering: pixelated;
    }
    .compact-topbar {
      margin-bottom: 6px;
    }
    .compact-world-box {
      position: relative;
      width: 100%;
    }
    .compact-world {
      height: 150px;
    }
    .compact-world-overlay {
      position: absolute;
      top: 5px;
      left: 5px;
      right: 5px;
      z-index: 3;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
      pointer-events: none;
    }
    .compact-world-overlay .pet-picker,
    .compact-world-overlay .compact-overlay-right {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .compact-world-overlay .pill {
      background: rgba(10, 14, 24, 0.68);
      color: #f8fafc;
      border-color: rgba(255, 255, 255, 0.16);
      padding: 2px 6px;
      font-size: 10px;
    }
    .compact-world-overlay .pill.active {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border-color: transparent;
    }
    .world-status-pill {
      font-size: 10px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 4px;
      background: rgba(10, 14, 24, 0.68);
      color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.16);
      white-space: nowrap;
    }
    .compact-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .compact-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 6px 4px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-editor-background);
      text-align: center;
      gap: 2px;
    }
    .compact-ring-wrap {
      width: 46px;
      height: 46px;
    }
    .compact-ring-pct {
      font-size: 10.5px;
    }
    .compact-text-card {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 7px 8px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-editor-background);
      gap: 4px;
    }
    .compact-text-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
    }
    .compact-title {
      font-size: 11px;
      font-weight: 600;
    }
    .compact-pct {
      font-size: 11.5px;
      font-weight: 700;
    }
    .compact-bar {
      margin-bottom: 0;
    }
    .compact-sub {
      font-size: 10px;
      color: var(--vscode-descriptionForeground);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .pet-shadow {
      width: 22px;
      height: 4px;
      margin-top: -2px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.38);
    }
    .scene-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
    .pixel-actors {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .pixel-actor {
      position: absolute;
      bottom: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: auto;
    }
    .pet-tag {
      font-size: 9.5px;
      line-height: 1;
      padding: 1px 4px;
      border-radius: 3px;
      background: rgba(0, 0, 0, 0.55);
      color: #ffffff;
      margin-bottom: 1px;
      white-space: nowrap;
    }
    .pixel-pet {
      image-rendering: pixelated;
    }
    .roam-walk {
      animation: pixel-roam 7s ease-in-out infinite alternate;
    }
    .pixel-pet.mood-happy {
      animation: pet-bob 1.2s steps(2, end) infinite;
    }
    .pixel-pet.mood-working {
      animation: pet-work 0.6s steps(2, end) infinite;
    }
    .pet-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      justify-content: center;
    }
    .pet-chip {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      font-size: 10.5px;
      padding: 1px 6px;
      border-radius: 4px;
      border: 1px solid var(--vscode-panel-border);
      background: var(--vscode-sideBar-background, var(--vscode-editor-background));
    }
    .mood-badge {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      text-align: center;
    }
    @keyframes pixel-roam {
      0% { transform: translateX(-10px); }
      100% { transform: translateX(14px); }
    }
    .pet-spark {
      transform-origin: center;
      animation: pet-spin 2.2s linear infinite;
    }
    .pet-zzz {
      animation: pet-float 2.4s ease-in-out infinite;
    }
    @keyframes pet-bob {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-2px); }
    }
    @keyframes pet-work {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-2px); }
    }
    @keyframes pet-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes pet-float {
      0%, 100% { opacity: 0.45; transform: translateY(0); }
      50% { opacity: 1; transform: translateY(-2px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .roam-walk, .pixel-pet, .pet-spark, .pet-zzz {
        animation: none !important;
      }
    }
    .bucket-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .bucket-row {
      padding: 8px 10px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-editor-background);
    }
    .bucket-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 5px;
    }
    .bucket-title {
      font-weight: 600;
      font-size: 12px;
    }
    .bucket-pct {
      font-weight: 700;
      font-size: 12px;
    }
    .bar-track {
      height: 5px;
      border-radius: 999px;
      background: var(--vscode-panel-border);
      overflow: hidden;
      margin-bottom: 6px;
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
      transition: width 0.25s ease;
    }
    .bucket-sub {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      flex-wrap: wrap;
    }
    .ring-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
    }
    .ring-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 6px;
      background: var(--vscode-editor-background);
    }
    .ring-wrap {
      position: relative;
      width: 60px;
      height: 60px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ring-pct {
      position: absolute;
      font-size: 11px;
      font-weight: 700;
    }
    .ring-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .bucket-reset, .bucket-clock {
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
    }
    .footer {
      margin-top: 10px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground);
      text-align: right;
    }
    .footer.stale {
      color: var(--vscode-charts-yellow, #cca700);
    }
    .log-section {
      margin-top: 14px;
      padding-top: 10px;
      border-top: 1px solid var(--vscode-panel-border);
    }
    .log-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }
    .log-title {
      font-weight: 600;
      font-size: 12px;
    }
    .estimate-pill {
      font-size: 10px;
      padding: 1px 5px;
      margin-left: 4px;
      border-radius: 3px;
      border: 1px solid var(--vscode-panel-border);
      color: var(--vscode-descriptionForeground);
      text-transform: uppercase;
    }
    .log-note, .log-empty, .log-files, .log-time {
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
    }
    .log-note {
      margin-bottom: 8px;
    }
    .log-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .log-entry {
      padding: 6px 8px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 5px;
      background: var(--vscode-editor-background);
    }
    .log-top {
      display: flex;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .log-deltas {
      font-size: 11px;
      font-weight: 600;
    }
    .log-files {
      word-break: break-word;
    }
    .acc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border: 1px solid var(--vscode-panel-border);
      border-radius: 5px;
      background: var(--vscode-editor-background);
    }
    .acc-row.active {
      border-color: var(--vscode-button-background);
    }
    .acc-row.drag-over {
      outline: 1px dashed var(--vscode-focusBorder);
    }
    .acc-main {
      min-width: 0;
      flex: 1;
    }
    .acc-title-line {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .drag-handle {
      cursor: grab;
      color: var(--vscode-descriptionForeground);
      font-size: 11px;
      user-select: none;
    }
    .acc-label {
      font-size: 11.5px;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .active-badge {
      font-size: 9.5px;
      padding: 1px 5px;
      border-radius: 999px;
      background: var(--vscode-charts-green, #388a34);
      color: #fff;
    }
    .acc-email, .acc-meta {
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .acc-actions {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }
    .icon-btn {
      border: 1px solid transparent;
      background: transparent;
      color: var(--vscode-descriptionForeground);
      cursor: pointer;
      padding: 1px 4px;
      border-radius: 3px;
      font-size: 12px;
    }
    .icon-btn:hover {
      color: var(--vscode-foreground);
      background: var(--vscode-list-hoverBackground);
    }
    .watermark {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border);
      text-align: center;
      font-size: 10.5px;
      color: var(--vscode-descriptionForeground);
      opacity: 0.75;
    }
  </style>
</head>
<body>
  <div id="root">${initialBody}</div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const root = document.getElementById('root');

    root.addEventListener('click', (e) => {
      const target = e.target;
      const el = target && target.nodeType === 1 ? target : target && target.parentElement;
      const btn = el && el.closest ? el.closest('button[data-action]') : null;
      if (!btn) return;
      vscode.postMessage({
        type: btn.getAttribute('data-action'),
        value: btn.getAttribute('data-value') || undefined
      });
    });

    let draggedAccountId = null;
    root.addEventListener('dragstart', (e) => {
      const row = e.target && e.target.closest ? e.target.closest('.acc-row[data-account-id]') : null;
      if (!row) return;
      draggedAccountId = row.getAttribute('data-account-id');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedAccountId || '');
      }
    });
    root.addEventListener('dragover', (e) => {
      const row = e.target && e.target.closest ? e.target.closest('.acc-row[data-account-id]') : null;
      if (!row || !draggedAccountId) return;
      e.preventDefault();
      row.classList.add('drag-over');
    });
    root.addEventListener('dragleave', (e) => {
      const row = e.target && e.target.closest ? e.target.closest('.acc-row[data-account-id]') : null;
      if (row) row.classList.remove('drag-over');
    });
    root.addEventListener('drop', (e) => {
      const row = e.target && e.target.closest ? e.target.closest('.acc-row[data-account-id]') : null;
      if (!row || !draggedAccountId) return;
      e.preventDefault();
      row.classList.remove('drag-over');
      const toId = row.getAttribute('data-account-id');
      if (toId && toId !== draggedAccountId) {
        vscode.postMessage({ type: 'reorderAccount', fromId: draggedAccountId, toId });
      }
      draggedAccountId = null;
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg && msg.type === 'render' && typeof msg.html === 'string') {
        root.innerHTML = msg.html;
      }
    });
  </script>
</body>
</html>`;
  }
}

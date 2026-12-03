import * as vscode from 'vscode';
import { AccountStore, getSnapshotAccountId } from './accounts';
import { PetCollectionStore } from './petWorld';
import { LocalQuotaClient } from './quotaClient';
import {
  buildSidebarViewModel,
  detectRecoveredGroups,
  didQuotaDrop,
  formatStatusBarText,
  formatTooltipText,
  getNewlyPassedResets,
} from './quotaLogic';
import { QuotaSidebarProvider, SidebarCallbacks } from './sidebarView';
import { DisplayMode, PetKind, QuotaSnapshot, SceneKind, StatusBarDisplay } from './types';
import { computeQuotaDeltas, UsageLogStore } from './usageLog';

const MIN_REFRESH_SECONDS = 30;
const DEFAULT_REFRESH_SECONDS = 60;
const COUNTDOWN_TICK_MS = 60_000;
const WORKING_STATE_DURATION_MS = 90_000;

function getRefreshIntervalMs(): number {
  const cfg = vscode.workspace.getConfiguration('quotaPet');
  const raw = cfg.get<number>('refreshIntervalSeconds', DEFAULT_REFRESH_SECONDS);
  const seconds = Number.isFinite(raw) ? Math.max(MIN_REFRESH_SECONDS, raw) : DEFAULT_REFRESH_SECONDS;
  return seconds * 1000;
}

function isNotifyOnRecoveryEnabled(): boolean {
  return vscode.workspace.getConfiguration('quotaPet').get<boolean>('notifyOnRecovery', true);
}

function getDisplayMode(): DisplayMode {
  const mode = vscode.workspace.getConfiguration('quotaPet').get<string>('displayMode', 'pet');
  return mode === 'ring' || mode === 'text' ? mode : 'pet';
}

function getPetType(): PetKind {
  const pet = vscode.workspace.getConfiguration('quotaPet').get<string>('petType', 'sprout');
  return pet === 'bot' || pet === 'owl' ? pet : 'sprout';
}

function getScene(): SceneKind {
  const scene = vscode.workspace.getConfiguration('quotaPet').get<string>('scene', 'farmland');
  return scene === 'future' || scene === 'waterlands' ? scene : 'farmland';
}

function getStatusBarDisplay(): StatusBarDisplay {
  const display = vscode.workspace.getConfiguration('quotaPet').get<string>('statusBarDisplay', 'lowest');
  return display === 'both' || display === 'gemini' || display === 'claude' ? display : 'lowest';
}

function toWorkspaceRelative(uri: vscode.Uri): string | null {
  if (uri.scheme !== 'file') {
    return null;
  }
  return vscode.workspace.asRelativePath(uri, false);
}

export function activate(context: vscode.ExtensionContext): void {
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBar.command = 'quotaPet.chooseStatusBarDisplay';
  statusBar.text = '$(sync~spin) Quota Pet: loading...';
  statusBar.tooltip = 'Connecting to local Antigravity language server...';
  statusBar.show();

  const client = new LocalQuotaClient();
  const usageLogStore = new UsageLogStore(context.globalState);
  const accountStore = new AccountStore(context.globalState);
  const petStore = new PetCollectionStore(context.globalState);
  const touchedFiles = new Set<string>();
  let lastSnapshot: QuotaSnapshot | null = null;
  let isStale = false;
  let isRefreshing = false;
  let workingUntilMs = 0;
  let currentMode: DisplayMode = getDisplayMode();
  let currentPet: PetKind = getPetType();
  let currentScene: SceneKind = getScene();
  let currentStatusBarDisplay: StatusBarDisplay = getStatusBarDisplay();
  const triggeredResets = new Set<string>();
  let pollTimer: NodeJS.Timeout | undefined;
  let countdownTimer: NodeJS.Timeout | undefined;

  let refreshQuota: () => Promise<void> = async () => {};
  let render: () => void = () => {};

  const clearUsageLog = async (): Promise<void> => {
    await usageLogStore.clear();
    render();
  };

  const addPetFlow = async (): Promise<void> => {
    const picked = await vscode.window.showQuickPick(
      [
        { label: 'Sprout', description: 'Pixel botanical sprout', petKind: 'sprout' as PetKind },
        { label: 'Bot', description: 'Pixel retro robot', petKind: 'bot' as PetKind },
        { label: 'Owl', description: 'Pixel night owl', petKind: 'owl' as PetKind },
      ],
      { placeHolder: 'Choose a pixel pet to add to your scene' }
    );
    if (!picked) {
      return;
    }
    const name = await vscode.window.showInputBox({
      prompt: `Name your ${picked.label}`,
      value: picked.label,
      validateInput: (v) => (v.trim().length === 0 ? 'Name cannot be empty' : undefined),
    });
    if (name === undefined) {
      return;
    }
    await petStore.addPet(picked.petKind, name);
    render();
  };

  const setStatusBarDisplay = (display: StatusBarDisplay): void => {
    currentStatusBarDisplay = display;
    render();
    void Promise.resolve(
      vscode.workspace
        .getConfiguration('quotaPet')
        .update('statusBarDisplay', display, vscode.ConfigurationTarget.Global)
    ).catch(() => {});
  };

  const chooseStatusBarDisplayFlow = async (): Promise<void> => {
    const picked = await vscode.window.showQuickPick(
      [
        { label: '$(sync) Refresh Quota Now', description: 'Poll local language server', action: 'refresh' as const },
        {
          label: '$(graph) Status Bar: Lowest Group (Auto)',
          description: currentStatusBarDisplay === 'lowest' ? 'Current' : 'Show whichever group is lower',
          action: 'lowest' as const,
        },
        {
          label: '$(list-flat) Status Bar: Both (Gemini & Claude/GPT)',
          description: currentStatusBarDisplay === 'both' ? 'Current' : 'Show both groups together',
          action: 'both' as const,
        },
        {
          label: '$(sparkle) Status Bar: Gemini Only',
          description: currentStatusBarDisplay === 'gemini' ? 'Current' : 'Always show Gemini quota',
          action: 'gemini' as const,
        },
        {
          label: '$(hubot) Status Bar: Claude/GPT Only',
          description: currentStatusBarDisplay === 'claude' ? 'Current' : 'Always show Claude/GPT quota',
          action: 'claude' as const,
        },
      ],
      { placeHolder: 'Refresh quota or choose what the status bar displays' }
    );
    if (!picked) {
      return;
    }
    if (picked.action === 'refresh') {
      await refreshQuota();
    } else {
      setStatusBarDisplay(picked.action);
    }
  };

  const switchAccountFlow = async (targetId?: string): Promise<void> => {
    if (Date.now() < workingUntilMs) {
      const choice = await vscode.window.showWarningMessage(
        'An agent task appears to be active (quota was dropping). Switching accounts now may interrupt it. Continue?',
        { modal: true },
        'Switch Anyway'
      );
      if (choice !== 'Switch Anyway') {
        return;
      }
    }

    try {
      await vscode.commands.executeCommand('antigravity.signOut');
      const target = targetId ? accountStore.getAccounts().find((a) => a.id === targetId) : undefined;
      void vscode.window.showInformationMessage(
        target
          ? `Signed out. Sign in as "${target.email ?? target.label}" via the Antigravity sidebar.`
          : 'Signed out. Sign in via the Antigravity sidebar.'
      );
    } catch (err) {
      void vscode.window.showErrorMessage(
        `Quota Pet: Could not sign out (${err instanceof Error ? err.message : String(err)})`
      );
    }
  };

  const callbacks: SidebarCallbacks = {
    onRefresh: () => {
      void refreshQuota();
    },
    onOpenFullView: () => {
      void vscode.commands.executeCommand('quotaPet.sidebarView.focus');
    },
    onClearLog: () => {
      void clearUsageLog();
    },
    onModeChanged: (mode) => {
      currentMode = mode;
      render();
      void Promise.resolve(
        vscode.workspace
          .getConfiguration('quotaPet')
          .update('displayMode', mode, vscode.ConfigurationTarget.Global)
      ).catch(() => {});
    },
    onStatusBarDisplayChanged: (display) => {
      setStatusBarDisplay(display);
    },
    onPetChanged: (pet) => {
      currentPet = pet;
      render();
      void Promise.resolve(
        vscode.workspace
          .getConfiguration('quotaPet')
          .update('petType', pet, vscode.ConfigurationTarget.Global)
      ).catch(() => {});
    },
    onSceneChanged: (scene) => {
      currentScene = scene;
      render();
      void Promise.resolve(
        vscode.workspace
          .getConfiguration('quotaPet')
          .update('scene', scene, vscode.ConfigurationTarget.Global)
      ).catch(() => {});
    },
    onAddPet: () => {
      void addPetFlow();
    },
    onRenamePet: (id) => {
      const existing = petStore.getPets().find((p) => p.id === id);
      if (!existing) {
        return;
      }
      void Promise.resolve(
        vscode.window.showInputBox({
          prompt: `Rename pet "${existing.name}"`,
          value: existing.name,
        })
      ).then(async (nextName) => {
        if (nextName && nextName.trim()) {
          await petStore.renamePet(id, nextName);
          render();
        }
      });
    },
    onRemovePet: (id) => {
      void petStore.removePet(id).then(() => render());
    },
    onAddOrSwitchAccount: (targetId) => {
      void switchAccountFlow(targetId);
    },
    onRenameAccount: (id) => {
      const existing = accountStore.getAccounts().find((a) => a.id === id);
      if (!existing) {
        return;
      }
      void Promise.resolve(
        vscode.window.showInputBox({
          prompt: `Rename label for ${existing.email ?? existing.id}`,
          value: existing.label,
        })
      ).then(async (nextLabel) => {
        if (nextLabel && nextLabel.trim()) {
          await accountStore.rename(id, nextLabel);
          render();
        }
      });
    },
    onRemoveAccount: (id) => {
      void accountStore.remove(id).then(() => render());
    },
    onReorderAccount: (fromId, toId) => {
      void accountStore.reorder(fromId, toId).then(() => render());
    },
  };

  const activityProvider = new QuotaSidebarProvider(callbacks, { compact: false });
  const explorerProvider = new QuotaSidebarProvider(callbacks, { compact: true });

  render = (): void => {
    const nowMs = Date.now();
    const isWorking = nowMs < workingUntilMs;

    if (!lastSnapshot) {
      statusBar.text = isStale ? '$(warning) Quota Pet: stale' : '$(sync~spin) Quota Pet: loading...';
      statusBar.tooltip = isStale
        ? 'Could not reach local Antigravity language server.\nClick to retry.'
        : 'Connecting to local Antigravity language server...';
    } else {
      statusBar.text = formatStatusBarText(lastSnapshot, nowMs, isStale, currentStatusBarDisplay);
      statusBar.tooltip = formatTooltipText(lastSnapshot, nowMs, isStale);
    }

    const vm = buildSidebarViewModel(
      lastSnapshot,
      currentMode,
      currentPet,
      isStale,
      isWorking,
      nowMs,
      usageLogStore.getEntries(),
      accountStore.getAccounts(),
      getSnapshotAccountId(lastSnapshot),
      currentScene,
      petStore.getPets(),
      currentStatusBarDisplay
    );

    activityProvider.update(vm);
    explorerProvider.update(vm);
  };

  refreshQuota = async (): Promise<void> => {
    if (isRefreshing) {
      return;
    }
    isRefreshing = true;
    try {
      const next = await client.fetchSnapshot();
      const recovered = detectRecoveredGroups(lastSnapshot, next);
      const deltas = computeQuotaDeltas(lastSnapshot, next);

      if (didQuotaDrop(lastSnapshot, next)) {
        workingUntilMs = Date.now() + WORKING_STATE_DURATION_MS;
      } else {
        workingUntilMs = 0;
      }

      if (deltas.length > 0) {
        await usageLogStore.addEntry(deltas, Array.from(touchedFiles), next.fetchedAt);
        touchedFiles.clear();
      }

      await accountStore.upsertFromSnapshot(next);

      lastSnapshot = next;
      isStale = false;

      if (recovered.length > 0 && isNotifyOnRecoveryEnabled()) {
        const label = recovered.join(' and ');
        void vscode.window.showInformationMessage(`Quota Pet: ${label} quota is usable again.`);
      }
    } catch {
      isStale = true;
    } finally {
      isRefreshing = false;
      render();
    }
  };

  const schedulePoll = (): void => {
    if (pollTimer) {
      clearInterval(pollTimer);
    }
    pollTimer = setInterval(() => {
      void refreshQuota();
    }, getRefreshIntervalMs());
  };

  countdownTimer = setInterval(() => {
    if (lastSnapshot) {
      const newlyPassed = getNewlyPassedResets(lastSnapshot, triggeredResets, Date.now());
      if (newlyPassed.length > 0) {
        for (const key of newlyPassed) {
          triggeredResets.add(key);
        }
        void refreshQuota();
        return;
      }
    }
    render();
  }, COUNTDOWN_TICK_MS);

  const recordFile = (uri: vscode.Uri): void => {
    const rel = toWorkspaceRelative(uri);
    if (rel) {
      touchedFiles.add(rel);
    }
  };

  context.subscriptions.push(
    statusBar,
    vscode.window.registerWebviewViewProvider('quotaPet.explorerView', explorerProvider),
    vscode.window.registerWebviewViewProvider(QuotaSidebarProvider.viewType, activityProvider),
    vscode.commands.registerCommand('quotaPet.refresh', () => refreshQuota()),
    vscode.commands.registerCommand('quotaPet.chooseStatusBarDisplay', () => chooseStatusBarDisplayFlow()),
    vscode.commands.registerCommand('quotaPet.addPet', () => addPetFlow()),
    vscode.commands.registerCommand('quotaPet.clearUsageLog', () => clearUsageLog()),
    vscode.workspace.onDidSaveTextDocument((doc) => recordFile(doc.uri)),
    vscode.workspace.onDidChangeTextDocument((e) => recordFile(e.document.uri)),
    vscode.workspace.onDidCreateFiles((e) => e.files.forEach(recordFile)),
    vscode.workspace.onDidDeleteFiles((e) => e.files.forEach(recordFile)),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('quotaPet.refreshIntervalSeconds')) {
        schedulePoll();
      }
      if (e.affectsConfiguration('quotaPet.displayMode')) {
        currentMode = getDisplayMode();
        render();
      }
      if (e.affectsConfiguration('quotaPet.petType')) {
        currentPet = getPetType();
        render();
      }
      if (e.affectsConfiguration('quotaPet.scene')) {
        currentScene = getScene();
        render();
      }
      if (e.affectsConfiguration('quotaPet.statusBarDisplay')) {
        currentStatusBarDisplay = getStatusBarDisplay();
        render();
      }
    }),
    {
      dispose: () => {
        if (pollTimer) {
          clearInterval(pollTimer);
        }
        if (countdownTimer) {
          clearInterval(countdownTimer);
        }
      },
    }
  );

  render();
  schedulePoll();
  void refreshQuota();
}

export function deactivate(): void {
  // Handled by context.subscriptions
}

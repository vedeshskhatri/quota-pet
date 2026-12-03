import { formatPercent, getGroupEffectiveState } from './quotaLogic';
import { QuotaSnapshot, SavedAccount } from './types';
import { StorageMemento } from './usageLog';

export const ACCOUNTS_STORAGE_KEY = 'quotaPet.accounts';

export function getSnapshotAccountId(snapshot: QuotaSnapshot | null): string | null {
  if (!snapshot) {
    return null;
  }
  return snapshot.accountEmail ?? snapshot.accountName ?? null;
}

export function formatSnapshotSummary(snapshot: QuotaSnapshot): string {
  const parts: string[] = [];
  const gemini = getGroupEffectiveState('gemini', snapshot.gemini5h, snapshot.geminiWeekly);
  if (gemini) {
    parts.push(`Gemini ${formatPercent(gemini.effectiveFraction)}%`);
  }
  const claude = getGroupEffectiveState('claude', snapshot.claude5h, snapshot.claudeWeekly);
  if (claude) {
    parts.push(`Claude/GPT ${formatPercent(claude.effectiveFraction)}%`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Quota N/A';
}

export class AccountStore {
  constructor(private readonly storage: StorageMemento) {}

  getAccounts(): SavedAccount[] {
    const raw = this.storage.get<unknown>(ACCOUNTS_STORAGE_KEY, []);
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.filter(
      (item): item is SavedAccount =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SavedAccount).id === 'string' &&
        typeof (item as SavedAccount).label === 'string'
    );
  }

  async upsertFromSnapshot(snapshot: QuotaSnapshot): Promise<SavedAccount[]> {
    const id = getSnapshotAccountId(snapshot);
    if (!id) {
      return this.getAccounts();
    }
    const accounts = this.getAccounts();
    const summary = formatSnapshotSummary(snapshot);
    const idx = accounts.findIndex((a) => a.id === id);

    if (idx >= 0) {
      accounts[idx] = {
        ...accounts[idx],
        email: snapshot.accountEmail ?? accounts[idx].email,
        planName: snapshot.planName ?? accounts[idx].planName,
        lastSummary: summary,
        lastSeenAt: snapshot.fetchedAt,
      };
    } else {
      const shortLabel = snapshot.accountEmail
        ? snapshot.accountEmail.split('@')[0]
        : snapshot.accountName ?? id;
      accounts.push({
        id,
        label: shortLabel,
        email: snapshot.accountEmail,
        planName: snapshot.planName,
        lastSummary: summary,
        lastSeenAt: snapshot.fetchedAt,
      });
    }

    await this.storage.update(ACCOUNTS_STORAGE_KEY, accounts);
    return accounts;
  }

  async rename(id: string, newLabel: string): Promise<SavedAccount[]> {
    const trimmed = newLabel.trim();
    if (!trimmed) {
      return this.getAccounts();
    }
    const accounts = this.getAccounts().map((a) => (a.id === id ? { ...a, label: trimmed } : a));
    await this.storage.update(ACCOUNTS_STORAGE_KEY, accounts);
    return accounts;
  }

  async remove(id: string): Promise<SavedAccount[]> {
    const accounts = this.getAccounts().filter((a) => a.id !== id);
    await this.storage.update(ACCOUNTS_STORAGE_KEY, accounts);
    return accounts;
  }

  async reorder(fromId: string, toId: string): Promise<SavedAccount[]> {
    if (fromId === toId) {
      return this.getAccounts();
    }
    const accounts = [...this.getAccounts()];
    const fromIdx = accounts.findIndex((a) => a.id === fromId);
    const toIdx = accounts.findIndex((a) => a.id === toId);
    if (fromIdx < 0 || toIdx < 0) {
      return accounts;
    }
    const [moved] = accounts.splice(fromIdx, 1);
    accounts.splice(toIdx, 0, moved);
    await this.storage.update(ACCOUNTS_STORAGE_KEY, accounts);
    return accounts;
  }
}

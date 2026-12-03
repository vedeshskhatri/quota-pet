import { QuotaBucket, QuotaDelta, QuotaSnapshot, UsageLogEntry } from './types';

export const USAGE_LOG_STORAGE_KEY = 'quotaPet.usageLog';
export const MAX_USAGE_LOG_ENTRIES = 100;

export interface StorageMemento {
  get<T>(key: string, defaultValue: T): T;
  update(key: string, value: unknown): Thenable<void> | Promise<void>;
}

const DROP_THRESHOLD = 0.0005;

export function computeQuotaDeltas(prev: QuotaSnapshot | null, next: QuotaSnapshot): QuotaDelta[] {
  if (!prev) {
    return [];
  }
  const pairs: Array<[string, string, QuotaBucket | null, QuotaBucket | null]> = [
    ['gemini-5h', 'Gemini 5h', prev.gemini5h, next.gemini5h],
    ['gemini-weekly', 'Gemini Weekly', prev.geminiWeekly, next.geminiWeekly],
    ['3p-5h', 'Claude/GPT 5h', prev.claude5h, next.claude5h],
    ['3p-weekly', 'Claude/GPT Weekly', prev.claudeWeekly, next.claudeWeekly],
  ];

  const deltas: QuotaDelta[] = [];
  for (const [bucketId, bucketLabel, p, n] of pairs) {
    if (!p || !n) {
      continue;
    }
    const diff = p.remainingFraction - n.remainingFraction;
    if (diff > DROP_THRESHOLD) {
      deltas.push({
        bucketId,
        bucketLabel,
        dropPercent: Math.max(0.1, Math.round(diff * 1000) / 10),
      });
    }
  }
  return deltas;
}

export class UsageLogStore {
  constructor(private readonly storage: StorageMemento) {}

  getEntries(): UsageLogEntry[] {
    const raw = this.storage.get<unknown>(USAGE_LOG_STORAGE_KEY, []);
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.filter(
      (item): item is UsageLogEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as UsageLogEntry).id === 'string' &&
        typeof (item as UsageLogEntry).timestamp === 'number' &&
        Array.isArray((item as UsageLogEntry).deltas) &&
        Array.isArray((item as UsageLogEntry).files)
    );
  }

  async addEntry(deltas: QuotaDelta[], files: string[], timestamp: number = Date.now()): Promise<UsageLogEntry[]> {
    const entry: UsageLogEntry = {
      id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp,
      deltas,
      files: [...new Set(files)].slice(0, 30),
      isEstimate: true,
    };
    const next = [entry, ...this.getEntries()].slice(0, MAX_USAGE_LOG_ENTRIES);
    await this.storage.update(USAGE_LOG_STORAGE_KEY, next);
    return next;
  }

  async clear(): Promise<void> {
    await this.storage.update(USAGE_LOG_STORAGE_KEY, []);
  }
}

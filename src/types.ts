export interface QuotaBucket {
  bucketId: string;
  window: '5h' | 'weekly' | string;
  remainingFraction: number;
  resetTime: string; // ISO-8601 UTC timestamp
}

export interface QuotaSnapshot {
  accountEmail?: string;
  accountName?: string;
  planName?: string;
  gemini5h: QuotaBucket | null;
  geminiWeekly: QuotaBucket | null;
  claude5h: QuotaBucket | null;
  claudeWeekly: QuotaBucket | null;
  fetchedAt: number; // epoch ms
}

export type ModelGroupKey = 'gemini' | 'claude';

export interface GroupEffectiveState {
  groupKey: ModelGroupKey;
  groupLabel: 'Gemini' | 'Claude/GPT';
  effectiveFraction: number;
  isExhausted: boolean;
  resetTime: string | null;
  verb: 'resets in' | 'back in';
}

export type DisplayMode = 'pet' | 'ring' | 'text';
export type StatusBarDisplay = 'lowest' | 'both' | 'gemini' | 'claude';
export type PetKind = 'sprout' | 'bot' | 'owl';
export type PetMood = 'happy' | 'tired' | 'asleep' | 'working';

export interface BucketDisplayItem {
  id: string;
  label: string;
  group: 'Gemini' | 'Claude/GPT';
  available: boolean;
  percent: number | null;
  verb: 'resets in' | 'back in';
  countdown: string;
  clockTime: string;
}

export interface SidebarViewModel {
  displayMode: DisplayMode;
  statusBarDisplay: StatusBarDisplay;
  petType: PetKind;
  petMood: PetMood;
  scene: SceneKind;
  pets: SavedPet[];
  accountLabel: string | null;
  planName: string | null;
  lowestGroupLabel: string | null;
  lowestPercent: number | null;
  isStale: boolean;
  hasData: boolean;
  lastUpdatedText: string;
  buckets: BucketDisplayItem[];
  usageLog: UsageLogEntry[];
  accounts: SavedAccount[];
  activeAccountId: string | null;
}

export interface QuotaDelta {
  bucketId: string;
  bucketLabel: string;
  dropPercent: number;
}

export interface UsageLogEntry {
  id: string;
  timestamp: number;
  deltas: QuotaDelta[];
  files: string[];
  isEstimate: true;
}

export interface SavedAccount {
  id: string; // email or fallback name
  label: string; // user-editable display label
  email?: string;
  planName?: string;
  lastSummary?: string; // e.g. "Gemini 71% · Claude/GPT 7%"
  lastSeenAt?: number; // epoch ms
}

export type SceneKind = 'farmland' | 'future' | 'waterlands';

export interface SavedPet {
  id: string;
  name: string;
  kind: PetKind;
}

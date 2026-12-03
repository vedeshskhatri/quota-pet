import {
  BucketDisplayItem,
  DisplayMode,
  GroupEffectiveState,
  ModelGroupKey,
  PetKind,
  PetMood,
  QuotaBucket,
  QuotaSnapshot,
  SavedAccount,
  SavedPet,
  SceneKind,
  SidebarViewModel,
  StatusBarDisplay,
  UsageLogEntry,
} from './types';

export function formatPercent(fraction: number): number {
  return Math.max(0, Math.min(100, Math.round(fraction * 100)));
}

export function isBucketEmpty(bucket: QuotaBucket): boolean {
  return formatPercent(bucket.remainingFraction) === 0;
}

/**
 * Formats a remaining duration in milliseconds as a concise human countdown,
 * e.g. "6d 23h", "2h 15m", "45m", "<1m", or "now".
 */
export function formatCountdown(msRemaining: number): string {
  if (!Number.isFinite(msRemaining) || msRemaining <= 0) {
    return 'now';
  }
  const totalMinutes = Math.floor(msRemaining / 60_000);
  if (totalMinutes < 1) {
    return '<1m';
  }
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

/**
 * Formats an ISO timestamp in local time, e.g.:
 * - "Today 9:22 PM"
 * - "Tomorrow 1:05 AM"
 * - "Thu 10 Dec, 4:22 PM"
 */
export function formatLocalClockTime(isoTime: string, nowMs: number = Date.now()): string {
  const target = new Date(isoTime);
  if (Number.isNaN(target.getTime())) {
    return 'unknown';
  }

  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const dayDiff = Math.round((startOfTarget - startOfToday) / 86_400_000);

  const timeStr = target.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (dayDiff === 0) {
    return `Today ${timeStr}`;
  }
  if (dayDiff === 1) {
    return `Tomorrow ${timeStr}`;
  }

  const weekday = target.toLocaleDateString(undefined, { weekday: 'short' });
  const day = target.getDate();
  const month = target.toLocaleDateString(undefined, { month: 'short' });
  return `${weekday} ${day} ${month}, ${timeStr}`;
}

function parseIsoMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Computes the effective remaining quota and reset time for a model group (5h + weekly).
 * - If both 5h and weekly are at 0%, uses the LATER reset time and "back in".
 * - If only one bucket is at 0%, uses that empty bucket's reset time and "back in".
 * - Otherwise uses the lower remaining fraction bucket (tie-breaking on 5h) and "resets in".
 */
export function getGroupEffectiveState(
  groupKey: ModelGroupKey,
  bucket5h: QuotaBucket | null,
  bucketWeekly: QuotaBucket | null
): GroupEffectiveState | null {
  const groupLabel = groupKey === 'gemini' ? 'Gemini' : 'Claude/GPT';

  if (!bucket5h && !bucketWeekly) {
    return null;
  }
  if (bucket5h && !bucketWeekly) {
    const empty = isBucketEmpty(bucket5h);
    return {
      groupKey,
      groupLabel,
      effectiveFraction: bucket5h.remainingFraction,
      isExhausted: empty,
      resetTime: bucket5h.resetTime,
      verb: empty ? 'back in' : 'resets in',
    };
  }
  if (!bucket5h && bucketWeekly) {
    const empty = isBucketEmpty(bucketWeekly);
    return {
      groupKey,
      groupLabel,
      effectiveFraction: bucketWeekly.remainingFraction,
      isExhausted: empty,
      resetTime: bucketWeekly.resetTime,
      verb: empty ? 'back in' : 'resets in',
    };
  }

  const b5 = bucket5h!;
  const bw = bucketWeekly!;
  const empty5 = isBucketEmpty(b5);
  const emptyW = isBucketEmpty(bw);

  if (empty5 && emptyW) {
    const laterReset = parseIsoMs(b5.resetTime) >= parseIsoMs(bw.resetTime) ? b5.resetTime : bw.resetTime;
    return {
      groupKey,
      groupLabel,
      effectiveFraction: 0,
      isExhausted: true,
      resetTime: laterReset,
      verb: 'back in',
    };
  }

  if (empty5) {
    return {
      groupKey,
      groupLabel,
      effectiveFraction: 0,
      isExhausted: true,
      resetTime: b5.resetTime,
      verb: 'back in',
    };
  }

  if (emptyW) {
    return {
      groupKey,
      groupLabel,
      effectiveFraction: 0,
      isExhausted: true,
      resetTime: bw.resetTime,
      verb: 'back in',
    };
  }

  const tighter = b5.remainingFraction <= bw.remainingFraction ? b5 : bw;
  return {
    groupKey,
    groupLabel,
    effectiveFraction: tighter.remainingFraction,
    isExhausted: false,
    resetTime: tighter.resetTime,
    verb: 'resets in',
  };
}

export function pickLowestGroup(snapshot: QuotaSnapshot): GroupEffectiveState | null {
  const gemini = getGroupEffectiveState('gemini', snapshot.gemini5h, snapshot.geminiWeekly);
  const claude = getGroupEffectiveState('claude', snapshot.claude5h, snapshot.claudeWeekly);

  if (!gemini) {
    return claude;
  }
  if (!claude) {
    return gemini;
  }
  return gemini.effectiveFraction <= claude.effectiveFraction ? gemini : claude;
}

export function formatShortAccountLabel(snapshot: QuotaSnapshot): string | null {
  if (snapshot.accountEmail) {
    const at = snapshot.accountEmail.indexOf('@');
    return at > 0 ? snapshot.accountEmail.slice(0, at) : snapshot.accountEmail;
  }
  return snapshot.accountName ?? null;
}

function formatSingleGroupStatus(state: GroupEffectiveState, nowMs: number): string {
  const pct = formatPercent(state.effectiveFraction);
  const resetPart = state.resetTime
    ? ` · ${state.verb} ${formatCountdown(parseIsoMs(state.resetTime) - nowMs)}`
    : '';
  return `${state.groupLabel} ${pct}%${resetPart}`;
}

function formatCompactGroupStatus(shortLabel: string, state: GroupEffectiveState | null, nowMs: number): string {
  if (!state) {
    return `${shortLabel} N/A`;
  }
  const pct = formatPercent(state.effectiveFraction);
  const resetPart = state.resetTime
    ? ` (${formatCountdown(parseIsoMs(state.resetTime) - nowMs)})`
    : '';
  return `${shortLabel} ${pct}%${resetPart}`;
}

export function formatStatusBarText(
  snapshot: QuotaSnapshot,
  nowMs: number,
  isStale: boolean,
  display: StatusBarDisplay = 'lowest'
): string {
  const account = formatShortAccountLabel(snapshot);
  const prefix = account ? `${account} · ` : '';
  const stalePrefix = isStale ? '$(warning) ' : '';
  const staleSuffix = isStale ? ' (stale)' : '';

  const gemini = getGroupEffectiveState('gemini', snapshot.gemini5h, snapshot.geminiWeekly);
  const claude = getGroupEffectiveState('claude', snapshot.claude5h, snapshot.claudeWeekly);

  if (display === 'both') {
    if (!gemini && !claude) {
      return isStale ? `$(warning) ${prefix}Quota stale` : `${prefix}Quota N/A`;
    }
    const gText = formatCompactGroupStatus('Gem', gemini, nowMs);
    const cText = formatCompactGroupStatus('C/G', claude, nowMs);
    return `${stalePrefix}${prefix}${gText} · ${cText}${staleSuffix}`;
  }

  let selected: GroupEffectiveState | null;
  if (display === 'gemini') {
    selected = gemini;
  } else if (display === 'claude') {
    selected = claude;
  } else {
    selected = pickLowestGroup(snapshot);
  }

  if (!selected) {
    if (display === 'gemini') {
      return `${stalePrefix}${prefix}Gemini N/A${staleSuffix}`;
    }
    if (display === 'claude') {
      return `${stalePrefix}${prefix}Claude/GPT N/A${staleSuffix}`;
    }
    return isStale ? `$(warning) ${prefix}Quota stale` : `${prefix}Quota N/A`;
  }

  return `${stalePrefix}${prefix}${formatSingleGroupStatus(selected, nowMs)}${staleSuffix}`;
}

export function formatBucketLine(label: string, bucket: QuotaBucket | null, nowMs: number): string {
  if (!bucket) {
    return `${label}: N/A (not enabled on this account)`;
  }
  const pct = formatPercent(bucket.remainingFraction);
  const verb = pct === 0 ? 'back in' : 'resets in';
  const countdown = formatCountdown(parseIsoMs(bucket.resetTime) - nowMs);
  const clock = formatLocalClockTime(bucket.resetTime, nowMs);
  return `${label}: ${pct}% · ${verb} ${countdown} (${clock})`;
}

export function formatTooltipText(snapshot: QuotaSnapshot, nowMs: number, isStale: boolean): string {
  const lines: string[] = [];
  if (snapshot.accountEmail || snapshot.accountName) {
    const who = snapshot.accountEmail ?? snapshot.accountName;
    const plan = snapshot.planName ? ` (${snapshot.planName})` : '';
    lines.push(`Account: ${who}${plan}`);
    lines.push('');
  }

  lines.push(formatBucketLine('Gemini 5-hour', snapshot.gemini5h, nowMs));
  lines.push(formatBucketLine('Gemini Weekly', snapshot.geminiWeekly, nowMs));
  lines.push(formatBucketLine('Claude/GPT 5-hour', snapshot.claude5h, nowMs));
  lines.push(formatBucketLine('Claude/GPT Weekly', snapshot.claudeWeekly, nowMs));

  const updatedClock = new Date(snapshot.fetchedAt).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  lines.push('');
  lines.push(isStale ? `Status: stale (last updated ${updatedClock})` : `Last updated: ${updatedClock}`);
  lines.push('Click to refresh or change status bar view');
  return lines.join('\n');
}

/**
 * Returns group labels that transitioned from exhausted (0%) to usable (>0%).
 */
export function detectRecoveredGroups(prev: QuotaSnapshot | null, next: QuotaSnapshot): Array<'Gemini' | 'Claude/GPT'> {
  if (!prev) {
    return [];
  }
  const recovered: Array<'Gemini' | 'Claude/GPT'> = [];
  const pairs: Array<[ModelGroupKey, QuotaBucket | null, QuotaBucket | null, QuotaBucket | null, QuotaBucket | null]> = [
    ['gemini', prev.gemini5h, prev.geminiWeekly, next.gemini5h, next.geminiWeekly],
    ['claude', prev.claude5h, prev.claudeWeekly, next.claude5h, next.claudeWeekly],
  ];

  for (const [key, p5, pw, n5, nw] of pairs) {
    const prevState = getGroupEffectiveState(key, p5, pw);
    const nextState = getGroupEffectiveState(key, n5, nw);
    if (prevState?.isExhausted && nextState && !nextState.isExhausted) {
      recovered.push(nextState.groupLabel);
    }
  }
  return recovered;
}

/**
 * Checks whether any bucket's reset time has passed since it was last seen,
 * returning newly-passed reset keys to mark as triggered.
 */
export function getNewlyPassedResets(
  snapshot: QuotaSnapshot,
  alreadyTriggered: Set<string>,
  nowMs: number
): string[] {
  const buckets = [snapshot.gemini5h, snapshot.geminiWeekly, snapshot.claude5h, snapshot.claudeWeekly];
  const passed: string[] = [];
  for (const b of buckets) {
    if (!b) {
      continue;
    }
    const key = `${b.bucketId}:${b.resetTime}`;
    if (alreadyTriggered.has(key)) {
      continue;
    }
    const resetMs = parseIsoMs(b.resetTime);
    if (resetMs > 0 && nowMs >= resetMs) {
      passed.push(key);
    }
  }
  return passed;
}

const DROP_EPSILON = 0.0005;

/**
 * Returns true if any bucket's remainingFraction decreased compared to the previous snapshot.
 */
export function didQuotaDrop(prev: QuotaSnapshot | null, next: QuotaSnapshot): boolean {
  if (!prev) {
    return false;
  }
  const pairs: Array<[QuotaBucket | null, QuotaBucket | null]> = [
    [prev.gemini5h, next.gemini5h],
    [prev.geminiWeekly, next.geminiWeekly],
    [prev.claude5h, next.claude5h],
    [prev.claudeWeekly, next.claudeWeekly],
  ];
  for (const [p, n] of pairs) {
    if (p && n && n.remainingFraction < p.remainingFraction - DROP_EPSILON) {
      return true;
    }
  }
  return false;
}

/**
 * Computes pet mood:
 * - working: while quota is actively dropping
 * - happy: lowest remaining > 50%
 * - tired: lowest remaining 20%..50% (inclusive)
 * - asleep: lowest remaining < 20%
 */
export function computePetMood(snapshot: QuotaSnapshot | null, isWorking: boolean): PetMood {
  if (isWorking) {
    return 'working';
  }
  if (!snapshot) {
    return 'tired';
  }
  const lowest = pickLowestGroup(snapshot);
  if (!lowest) {
    return 'tired';
  }
  const pct = formatPercent(lowest.effectiveFraction);
  if (pct > 50) {
    return 'happy';
  }
  if (pct >= 20) {
    return 'tired';
  }
  return 'asleep';
}

function toDisplayItem(
  id: string,
  label: string,
  group: 'Gemini' | 'Claude/GPT',
  bucket: QuotaBucket | null,
  nowMs: number
): BucketDisplayItem {
  if (!bucket) {
    return {
      id,
      label,
      group,
      available: false,
      percent: null,
      verb: 'resets in',
      countdown: 'N/A',
      clockTime: 'Not enabled',
    };
  }
  const pct = formatPercent(bucket.remainingFraction);
  return {
    id,
    label,
    group,
    available: true,
    percent: pct,
    verb: pct === 0 ? 'back in' : 'resets in',
    countdown: formatCountdown(parseIsoMs(bucket.resetTime) - nowMs),
    clockTime: formatLocalClockTime(bucket.resetTime, nowMs),
  };
}

export function buildSidebarViewModel(
  snapshot: QuotaSnapshot | null,
  displayMode: DisplayMode,
  petType: PetKind,
  isStale: boolean,
  isWorking: boolean,
  nowMs: number,
  usageLog: UsageLogEntry[] = [],
  accounts: SavedAccount[] = [],
  activeAccountId: string | null = null,
  scene: SceneKind = 'farmland',
  pets: SavedPet[] = [{ id: 'default-sprout', name: 'Sprout', kind: 'sprout' }],
  statusBarDisplay: StatusBarDisplay = 'lowest'
): SidebarViewModel {
  const petMood = computePetMood(snapshot, isWorking);

  if (!snapshot) {
    return {
      displayMode,
      statusBarDisplay,
      petType,
      petMood,
      scene,
      pets,
      accountLabel: null,
      planName: null,
      lowestGroupLabel: null,
      lowestPercent: null,
      isStale,
      hasData: false,
      lastUpdatedText: isStale ? 'Waiting for language server' : 'Loading...',
      buckets: [
        toDisplayItem('gemini-5h', 'Gemini 5-hour', 'Gemini', null, nowMs),
        toDisplayItem('gemini-weekly', 'Gemini Weekly', 'Gemini', null, nowMs),
        toDisplayItem('3p-5h', 'Claude/GPT 5-hour', 'Claude/GPT', null, nowMs),
        toDisplayItem('3p-weekly', 'Claude/GPT Weekly', 'Claude/GPT', null, nowMs),
      ],
      usageLog,
      accounts,
      activeAccountId,
    };
  }

  const lowest = pickLowestGroup(snapshot);
  const updatedClock = new Date(snapshot.fetchedAt).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return {
    displayMode,
    statusBarDisplay,
    petType,
    petMood,
    scene,
    pets,
    accountLabel: snapshot.accountEmail ?? snapshot.accountName ?? null,
    planName: snapshot.planName ?? null,
    lowestGroupLabel: lowest?.groupLabel ?? null,
    lowestPercent: lowest ? formatPercent(lowest.effectiveFraction) : null,
    isStale,
    hasData: true,
    lastUpdatedText: isStale ? `Stale · last updated ${updatedClock}` : `Updated ${updatedClock}`,
    buckets: [
      toDisplayItem('gemini-5h', 'Gemini 5-hour', 'Gemini', snapshot.gemini5h, nowMs),
      toDisplayItem('gemini-weekly', 'Gemini Weekly', 'Gemini', snapshot.geminiWeekly, nowMs),
      toDisplayItem('3p-5h', 'Claude/GPT 5-hour', 'Claude/GPT', snapshot.claude5h, nowMs),
      toDisplayItem('3p-weekly', 'Claude/GPT Weekly', 'Claude/GPT', snapshot.claudeWeekly, nowMs),
    ],
    usageLog,
    accounts,
    activeAccountId,
  };
}

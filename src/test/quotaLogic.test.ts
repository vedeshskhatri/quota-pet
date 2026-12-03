import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseQuotaSummary } from '../quotaClient';
import {
  computePetMood,
  detectRecoveredGroups,
  didQuotaDrop,
  formatCountdown,
  formatLocalClockTime,
  formatStatusBarText,
  getGroupEffectiveState,
  getNewlyPassedResets,
  pickLowestGroup,
} from '../quotaLogic';
import { AccountStore } from '../accounts';
import { PetCollectionStore } from '../petWorld';
import { QuotaBucket, QuotaSnapshot } from '../types';
import { computeQuotaDeltas, MAX_USAGE_LOG_ENTRIES, StorageMemento, UsageLogStore } from '../usageLog';

function makeBucket(
  bucketId: string,
  remainingFraction: number,
  resetTime: string,
  window: '5h' | 'weekly' = '5h'
): QuotaBucket {
  return { bucketId, window, remainingFraction, resetTime };
}

describe('formatCountdown', () => {
  it('formats days, hours, minutes, sub-minute, and expired durations', () => {
    assert.equal(formatCountdown(0), 'now');
    assert.equal(formatCountdown(-5000), 'now');
    assert.equal(formatCountdown(30_000), '<1m');
    assert.equal(formatCountdown(45 * 60_000), '45m');
    assert.equal(formatCountdown((2 * 60 + 15) * 60_000), '2h 15m');
    assert.equal(formatCountdown(3 * 60 * 60_000), '3h');
    assert.equal(formatCountdown((6 * 24 + 23) * 3_600_000), '6d 23h');
    assert.equal(formatCountdown(2 * 24 * 3_600_000), '2d');
  });
});

describe('formatLocalClockTime', () => {
  it('labels Today, Tomorrow, and future dates with weekday/day/month', () => {
    const now = new Date(2026, 11, 3, 10, 0, 0).getTime(); // Dec 3, 2026 10:00 AM local
    const todayLater = new Date(2026, 11, 3, 21, 22, 0).toISOString();
    const tomorrow = new Date(2026, 11, 4, 9, 5, 0).toISOString();
    const nextWeek = new Date(2026, 11, 10, 16, 22, 0).toISOString();

    assert.ok(formatLocalClockTime(todayLater, now).startsWith('Today '));
    assert.ok(formatLocalClockTime(tomorrow, now).startsWith('Tomorrow '));
    assert.match(formatLocalClockTime(nextWeek, now), /^(Thu|Wed|Fri) 10 Dec, /);
  });
});

describe('getGroupEffectiveState', () => {
  it('uses "resets in" and the tighter bucket when both buckets are > 0%', () => {
    const b5 = makeBucket('gemini-5h', 0.42, '2026-12-03T15:00:00Z', '5h');
    const bw = makeBucket('gemini-weekly', 0.85, '2026-12-08T13:00:00Z', 'weekly');

    const state = getGroupEffectiveState('gemini', b5, bw);
    assert.ok(state);
    assert.equal(state.isExhausted, false);
    assert.equal(state.verb, 'resets in');
    assert.equal(state.effectiveFraction, 0.42);
    assert.equal(state.resetTime, '2026-12-03T15:00:00Z');
  });

  it('uses "back in" and the empty bucket reset time when only one bucket is 0%', () => {
    const b5 = makeBucket('3p-5h', 0.5, '2026-12-03T15:00:00Z', '5h');
    const bw = makeBucket('3p-weekly', 0, '2026-12-10T10:00:00Z', 'weekly');

    const state = getGroupEffectiveState('claude', b5, bw);
    assert.ok(state);
    assert.equal(state.isExhausted, true);
    assert.equal(state.verb, 'back in');
    assert.equal(state.effectiveFraction, 0);
    assert.equal(state.resetTime, '2026-12-10T10:00:00Z');
  });

  it('uses the LATER reset time when BOTH 5h and weekly buckets are 0%', () => {
    const b5 = makeBucket('claude-5h', 0, '2026-12-03T15:00:00Z', '5h');
    const bw = makeBucket('claude-weekly', 0, '2026-12-10T10:00:00Z', 'weekly');

    const state = getGroupEffectiveState('claude', b5, bw);
    assert.ok(state);
    assert.equal(state.isExhausted, true);
    assert.equal(state.verb, 'back in');
    assert.equal(state.effectiveFraction, 0);
    assert.equal(state.resetTime, '2026-12-10T10:00:00Z');

    // Also verify regardless of which order is later
    const b5Later = makeBucket('claude-5h', 0, '2026-12-12T10:00:00Z', '5h');
    const state2 = getGroupEffectiveState('claude', b5Later, bw);
    assert.equal(state2?.resetTime, '2026-12-12T10:00:00Z');
  });
});

describe('pickLowestGroup & status bar formatting', () => {
  it('picks the lowest group and formats status bar text with countdown', () => {
    const now = Date.parse('2026-12-03T10:00:00Z');
    const snap: QuotaSnapshot = {
      accountEmail: 'vedesh@example.com',
      gemini5h: makeBucket('gemini-5h', 0.74, '2026-12-03T14:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.86, '2026-12-08T13:00:00Z', 'weekly'),
      claude5h: makeBucket('3p-5h', 0.42, '2026-12-03T12:15:00Z', '5h'),
      claudeWeekly: makeBucket('3p-weekly', 0.54, '2026-12-10T10:00:00Z', 'weekly'),
      fetchedAt: now,
    };

    const lowest = pickLowestGroup(snap);
    assert.equal(lowest?.groupLabel, 'Claude/GPT');

    const text = formatStatusBarText(snap, now, false);
    assert.equal(text, 'vedesh · Claude/GPT 42% · resets in 2h 15m');

    const staleText = formatStatusBarText(snap, now, true);
    assert.equal(staleText, '$(warning) vedesh · Claude/GPT 42% · resets in 2h 15m (stale)');
  });

  it('supports switching status bar display between lowest, both, gemini, and claude', () => {
    const now = Date.parse('2026-12-03T10:00:00Z');
    const snap: QuotaSnapshot = {
      accountEmail: 'vedesh@example.com',
      gemini5h: makeBucket('gemini-5h', 0.74, '2026-12-03T14:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.86, '2026-12-08T13:00:00Z', 'weekly'),
      claude5h: makeBucket('3p-5h', 0.42, '2026-12-03T12:15:00Z', '5h'),
      claudeWeekly: makeBucket('3p-weekly', 0.54, '2026-12-10T10:00:00Z', 'weekly'),
      fetchedAt: now,
    };

    assert.equal(
      formatStatusBarText(snap, now, false, 'both'),
      'vedesh · Gem 74% (4h) · C/G 42% (2h 15m)'
    );
    assert.equal(
      formatStatusBarText(snap, now, false, 'gemini'),
      'vedesh · Gemini 74% · resets in 4h'
    );
    assert.equal(
      formatStatusBarText(snap, now, false, 'claude'),
      'vedesh · Claude/GPT 42% · resets in 2h 15m'
    );
  });
});

describe('detectRecoveredGroups & getNewlyPassedResets', () => {
  it('detects transition from exhausted to usable once', () => {
    const prev: QuotaSnapshot = {
      gemini5h: makeBucket('gemini-5h', 0, '2026-12-03T12:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.5, '2026-12-08T12:00:00Z', 'weekly'),
      claude5h: makeBucket('3p-5h', 0.3, '2026-12-03T12:00:00Z', '5h'),
      claudeWeekly: makeBucket('3p-weekly', 0.6, '2026-12-08T12:00:00Z', 'weekly'),
      fetchedAt: 1000,
    };
    const next: QuotaSnapshot = {
      ...prev,
      gemini5h: makeBucket('gemini-5h', 1, '2026-12-03T17:00:00Z', '5h'),
      fetchedAt: 2000,
    };

    assert.deepEqual(detectRecoveredGroups(prev, next), ['Gemini']);
    assert.deepEqual(detectRecoveredGroups(next, next), []);
  });

  it('triggers refresh once when a reset time passes', () => {
    const snap: QuotaSnapshot = {
      gemini5h: makeBucket('gemini-5h', 0.5, '2026-12-03T12:00:00Z', '5h'),
      geminiWeekly: null,
      claude5h: null,
      claudeWeekly: null,
      fetchedAt: Date.parse('2026-12-03T11:00:00Z'),
    };
    const seen = new Set<string>();
    const before = Date.parse('2026-12-03T11:59:00Z');
    const after = Date.parse('2026-12-03T12:00:05Z');

    assert.deepEqual(getNewlyPassedResets(snap, seen, before), []);
    const passed = getNewlyPassedResets(snap, seen, after);
    assert.deepEqual(passed, ['gemini-5h:2026-12-03T12:00:00Z']);
    for (const k of passed) {
      seen.add(k);
    }
    assert.deepEqual(getNewlyPassedResets(snap, seen, after + 60_000), []);
  });
});

describe('parseQuotaSummary', () => {
  it('parses all 4 buckets from RetrieveUserQuotaSummary and GetUserStatus', () => {
    const parsed = parseQuotaSummary(
      {
        response: {
          groups: [
            {
              displayName: 'Gemini Models',
              buckets: [
                { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.86, resetTime: '2026-12-08T13:11:38Z' },
                { bucketId: 'gemini-5h', window: '5h', remainingFraction: 0.74, resetTime: '2026-12-03T15:30:04Z' },
              ],
            },
            {
              displayName: 'Claude and GPT models',
              buckets: [
                { bucketId: '3p-weekly', window: 'weekly', remainingFraction: 0.54, resetTime: '2026-12-10T10:38:44Z' },
                { bucketId: '3p-5h', window: '5h', remainingFraction: 0.07, resetTime: '2026-12-03T15:38:44Z' },
              ],
            },
          ],
        },
      },
      {
        userStatus: {
          email: 'user@example.com',
          name: 'User',
          userTier: { name: 'Google AI Pro' },
        },
      },
      123456
    );

    assert.equal(parsed.accountEmail, 'user@example.com');
    assert.equal(parsed.planName, 'Google AI Pro');
    assert.equal(parsed.gemini5h?.remainingFraction, 0.74);
    assert.equal(parsed.geminiWeekly?.remainingFraction, 0.86);
    assert.equal(parsed.claude5h?.remainingFraction, 0.07);
    assert.equal(parsed.claudeWeekly?.remainingFraction, 0.54);
  });
});

describe('computePetMood & didQuotaDrop', () => {
  const baseSnap: QuotaSnapshot = {
    gemini5h: makeBucket('gemini-5h', 0.8, '2026-12-03T15:00:00Z', '5h'),
    geminiWeekly: makeBucket('gemini-weekly', 0.9, '2026-12-08T13:00:00Z', 'weekly'),
    claude5h: makeBucket('3p-5h', 0.6, '2026-12-03T15:00:00Z', '5h'),
    claudeWeekly: makeBucket('3p-weekly', 0.7, '2026-12-10T10:00:00Z', 'weekly'),
    fetchedAt: 1000,
  };

  it('returns happy (>50%), tired (20-50%), asleep (<20%), and working when dropping', () => {
    assert.equal(computePetMood(baseSnap, false), 'happy');
    assert.equal(computePetMood(baseSnap, true), 'working');

    const tiredSnap: QuotaSnapshot = {
      ...baseSnap,
      claude5h: makeBucket('3p-5h', 0.35, '2026-12-03T15:00:00Z', '5h'),
    };
    assert.equal(computePetMood(tiredSnap, false), 'tired');

    const asleepSnap: QuotaSnapshot = {
      ...baseSnap,
      claude5h: makeBucket('3p-5h', 0.12, '2026-12-03T15:00:00Z', '5h'),
    };
    assert.equal(computePetMood(asleepSnap, false), 'asleep');
  });

  it('detects quota drop between snapshots', () => {
    const dropped: QuotaSnapshot = {
      ...baseSnap,
      gemini5h: makeBucket('gemini-5h', 0.75, '2026-12-03T15:00:00Z', '5h'),
    };
    assert.equal(didQuotaDrop(null, baseSnap), false);
    assert.equal(didQuotaDrop(baseSnap, baseSnap), false);
    assert.equal(didQuotaDrop(baseSnap, dropped), true);
  });
});

describe('computeQuotaDeltas & UsageLogStore', () => {
  it('computes quota drop percentages across buckets', () => {
    const prev: QuotaSnapshot = {
      gemini5h: makeBucket('gemini-5h', 0.8, '2026-12-03T15:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.9, '2026-12-08T13:00:00Z', 'weekly'),
      claude5h: makeBucket('3p-5h', 0.5, '2026-12-03T15:00:00Z', '5h'),
      claudeWeekly: makeBucket('3p-weekly', 0.7, '2026-12-10T10:00:00Z', 'weekly'),
      fetchedAt: 1000,
    };
    const next: QuotaSnapshot = {
      ...prev,
      gemini5h: makeBucket('gemini-5h', 0.765, '2026-12-03T15:00:00Z', '5h'),
      claude5h: makeBucket('3p-5h', 0.45, '2026-12-03T15:00:00Z', '5h'),
      fetchedAt: 2000,
    };

    const deltas = computeQuotaDeltas(prev, next);
    assert.deepEqual(deltas, [
      { bucketId: 'gemini-5h', bucketLabel: 'Gemini 5h', dropPercent: 3.5 },
      { bucketId: '3p-5h', bucketLabel: 'Claude/GPT 5h', dropPercent: 5 },
    ]);
  });

  it('stores, caps, deduplicates files, and clears usage log entries', async () => {
    const map = new Map<string, unknown>();
    const memento: StorageMemento = {
      get<T>(key: string, defaultValue: T): T {
        return map.has(key) ? (map.get(key) as T) : defaultValue;
      },
      async update(key: string, value: unknown): Promise<void> {
        map.set(key, value);
      },
    };

    const store = new UsageLogStore(memento);
    assert.deepEqual(store.getEntries(), []);

    await store.addEntry(
      [{ bucketId: 'gemini-5h', bucketLabel: 'Gemini 5h', dropPercent: 2 }],
      ['src/a.ts', 'src/a.ts', 'src/b.ts'],
      1000
    );

    const entries = store.getEntries();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].isEstimate, true);
    assert.deepEqual(entries[0].files, ['src/a.ts', 'src/b.ts']);

    for (let i = 0; i < MAX_USAGE_LOG_ENTRIES + 5; i++) {
      await store.addEntry([{ bucketId: 'gemini-5h', bucketLabel: 'Gemini 5h', dropPercent: 1 }], [], 2000 + i);
    }
    assert.equal(store.getEntries().length, MAX_USAGE_LOG_ENTRIES);

    await store.clear();
    assert.deepEqual(store.getEntries(), []);
  });
});

describe('AccountStore', () => {
  it('upserts, renames, reorders, and removes saved accounts without storing tokens', async () => {
    const map = new Map<string, unknown>();
    const memento: StorageMemento = {
      get<T>(key: string, defaultValue: T): T {
        return map.has(key) ? (map.get(key) as T) : defaultValue;
      },
      async update(key: string, value: unknown): Promise<void> {
        map.set(key, value);
      },
    };

    const store = new AccountStore(memento);
    const snap1: QuotaSnapshot = {
      accountEmail: 'first@example.com',
      gemini5h: makeBucket('gemini-5h', 0.8, '2026-12-03T15:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.9, '2026-12-08T13:00:00Z', 'weekly'),
      claude5h: null,
      claudeWeekly: null,
      fetchedAt: 1000,
    };
    const snap2: QuotaSnapshot = {
      accountEmail: 'second@example.com',
      gemini5h: makeBucket('gemini-5h', 0.4, '2026-12-03T15:00:00Z', '5h'),
      geminiWeekly: makeBucket('gemini-weekly', 0.5, '2026-12-08T13:00:00Z', 'weekly'),
      claude5h: null,
      claudeWeekly: null,
      fetchedAt: 2000,
    };

    await store.upsertFromSnapshot(snap1);
    await store.upsertFromSnapshot(snap2);
    assert.deepEqual(
      store.getAccounts().map((a) => a.id),
      ['first@example.com', 'second@example.com']
    );

    await store.rename('first@example.com', 'Work');
    assert.equal(store.getAccounts()[0].label, 'Work');

    await store.reorder('second@example.com', 'first@example.com');
    assert.deepEqual(
      store.getAccounts().map((a) => a.id),
      ['second@example.com', 'first@example.com']
    );

    await store.remove('second@example.com');
    assert.deepEqual(
      store.getAccounts().map((a) => a.id),
      ['first@example.com']
    );
  });
});

describe('PetCollectionStore', () => {
  it('defaults to one pet and supports add, rename, and remove (keeping at least 1)', async () => {
    const map = new Map<string, unknown>();
    const memento: StorageMemento = {
      get<T>(key: string, defaultValue: T): T {
        return map.has(key) ? (map.get(key) as T) : defaultValue;
      },
      async update(key: string, value: unknown): Promise<void> {
        map.set(key, value);
      },
    };

    const store = new PetCollectionStore(memento);
    assert.equal(store.getPets().length, 1);

    const afterAdd = await store.addPet('owl', 'Hoot');
    assert.equal(afterAdd.length, 2);
    assert.equal(afterAdd[1].name, 'Hoot');

    const afterRename = await store.renamePet(afterAdd[1].id, 'NightOwl');
    assert.equal(afterRename[1].name, 'NightOwl');

    const afterRemove = await store.removePet(afterAdd[1].id);
    assert.equal(afterRemove.length, 1);

    // Removing the last pet is a no-op
    const stillOne = await store.removePet(afterRemove[0].id);
    assert.equal(stillOne.length, 1);
  });
});

import { discoverHubEndpoints, HubEndpoint } from './daemonDiscovery';
import { QuotaBucket, QuotaSnapshot } from './types';

interface RawBucket {
  bucketId?: unknown;
  window?: unknown;
  remainingFraction?: unknown;
  resetTime?: unknown;
}

interface RawGroup {
  displayName?: unknown;
  buckets?: unknown;
}

interface RetrieveUserQuotaSummaryResponse {
  response?: {
    groups?: RawGroup[];
  };
}

interface GetUserStatusResponse {
  userStatus?: {
    name?: unknown;
    email?: unknown;
    userTier?: {
      name?: unknown;
    };
    planStatus?: {
      planInfo?: {
        planName?: unknown;
      };
    };
  };
}

const REQUEST_TIMEOUT_MS = 4000;

async function postLocalRpc<T>(endpoint: HubEndpoint, method: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(
      `http://127.0.0.1:${endpoint.httpPort}/exa.language_server_pb.LanguageServerService/${method}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-codeium-csrf-token': endpoint.csrfToken,
        },
        body: '{}',
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      throw new Error(`Language server ${method} returned HTTP ${res.status}`);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function toQuotaBucket(raw: RawBucket): QuotaBucket | null {
  if (typeof raw.bucketId !== 'string' || typeof raw.resetTime !== 'string') {
    return null;
  }
  const frac = typeof raw.remainingFraction === 'number' ? raw.remainingFraction : 0;
  return {
    bucketId: raw.bucketId,
    window: typeof raw.window === 'string' ? raw.window : '',
    remainingFraction: Math.max(0, Math.min(1, frac)),
    resetTime: raw.resetTime,
  };
}

export function parseQuotaSummary(
  quotaResp: RetrieveUserQuotaSummaryResponse,
  userResp: GetUserStatusResponse | null,
  fetchedAt: number = Date.now()
): QuotaSnapshot {
  let gemini5h: QuotaBucket | null = null;
  let geminiWeekly: QuotaBucket | null = null;
  let claude5h: QuotaBucket | null = null;
  let claudeWeekly: QuotaBucket | null = null;

  const groups = quotaResp.response?.groups ?? [];
  for (const group of groups) {
    const rawBuckets = Array.isArray(group.buckets) ? (group.buckets as RawBucket[]) : [];
    for (const raw of rawBuckets) {
      const bucket = toQuotaBucket(raw);
      if (!bucket) {
        continue;
      }
      if (bucket.bucketId === 'gemini-5h') {
        gemini5h = bucket;
      } else if (bucket.bucketId === 'gemini-weekly') {
        geminiWeekly = bucket;
      } else if (bucket.bucketId === '3p-5h') {
        claude5h = bucket;
      } else if (bucket.bucketId === '3p-weekly') {
        claudeWeekly = bucket;
      }
    }
  }

  const userStatus = userResp?.userStatus;
  return {
    accountEmail: typeof userStatus?.email === 'string' ? userStatus.email : undefined,
    accountName: typeof userStatus?.name === 'string' ? userStatus.name : undefined,
    planName:
      typeof userStatus?.userTier?.name === 'string'
        ? userStatus.userTier.name
        : typeof userStatus?.planStatus?.planInfo?.planName === 'string'
          ? userStatus.planStatus.planInfo.planName
          : undefined,
    gemini5h,
    geminiWeekly,
    claude5h,
    claudeWeekly,
    fetchedAt,
  };
}

export class LocalQuotaClient {
  async fetchSnapshot(): Promise<QuotaSnapshot> {
    const endpoints = await discoverHubEndpoints();
    if (endpoints.length === 0) {
      throw new Error('No live Antigravity language server hub file found');
    }

    let lastError: unknown;
    for (const ep of endpoints) {
      try {
        return await this.fetchFromEndpoint(ep);
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError instanceof Error ? lastError : new Error('Failed to reach local language server');
  }

  private async fetchFromEndpoint(endpoint: HubEndpoint): Promise<QuotaSnapshot> {
    const [quotaResp, userResp] = await Promise.all([
      postLocalRpc<RetrieveUserQuotaSummaryResponse>(endpoint, 'RetrieveUserQuotaSummary'),
      postLocalRpc<GetUserStatusResponse>(endpoint, 'GetUserStatus').catch(() => null),
    ]);
    return parseQuotaSummary(quotaResp, userResp, Date.now());
  }
}

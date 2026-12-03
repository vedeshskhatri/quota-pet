import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';

export interface HubEndpoint {
  pid: number;
  httpPort: number;
  httpsPort?: number;
  csrfToken: string;
}

const DEFAULT_DAEMON_DIR = path.join(os.homedir(), '.gemini', 'antigravity', 'daemon');

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) {
    return true; // Unknown PID: still allow HTTP probe
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return code === 'EPERM';
  }
}

/**
 * Discovers candidate local Antigravity language server hub files, newest first,
 * skipping dead PIDs so stale hub files do not cause timeouts or wrong-account reads.
 * Never logs or exposes csrfToken.
 */
export async function discoverHubEndpoints(daemonDir: string = DEFAULT_DAEMON_DIR): Promise<HubEndpoint[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(daemonDir);
  } catch {
    return [];
  }

  const hubFiles = entries.filter((name) => /^hub_\d+\.json$/i.test(name));
  const withStats = await Promise.all(
    hubFiles.map(async (name) => {
      const fullPath = path.join(daemonDir, name);
      try {
        const stat = await fs.stat(fullPath);
        return { fullPath, mtimeMs: stat.mtimeMs };
      } catch {
        return null;
      }
    })
  );

  const sorted = withStats
    .filter((x): x is { fullPath: string; mtimeMs: number } => x !== null)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const endpoints: HubEndpoint[] = [];
  for (const item of sorted.slice(0, 15)) {
    try {
      const raw = await fs.readFile(item.fullPath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const pid = typeof parsed.pid === 'number' ? parsed.pid : 0;
      if (
        typeof parsed.httpPort === 'number' &&
        typeof parsed.csrfToken === 'string' &&
        parsed.csrfToken.length > 0 &&
        isPidAlive(pid)
      ) {
        endpoints.push({
          pid,
          httpPort: parsed.httpPort,
          httpsPort: typeof parsed.httpsPort === 'number' ? parsed.httpsPort : undefined,
          csrfToken: parsed.csrfToken,
        });
      }
    } catch {
      // Ignore malformed or transient hub files
    }
  }

  return endpoints;
}

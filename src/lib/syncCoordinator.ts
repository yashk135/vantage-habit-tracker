// Coordinates local IndexedDB mutations, serialized per-key Supabase writes,
// Realtime echo suppression, and concurrency protection for full workspace sync.

let localMutationEpoch = 0;
let lastLocalCloudWriteAt = 0;
let pendingDirectWriteCount = 0;

const writeQueues = new Map<string, Promise<void>>();
const idleWaiters = new Set<() => void>();

export function getLocalMutationEpoch(): number {
  return localMutationEpoch;
}

export function bumpLocalMutationEpoch(): number {
  localMutationEpoch += 1;
  return localMutationEpoch;
}

export function getLastLocalCloudWriteAt(): number {
  return lastLocalCloudWriteAt;
}

export function markLocalCloudWrite(): void {
  lastLocalCloudWriteAt = Date.now();
}

export function hasPendingCloudWrites(): boolean {
  return pendingDirectWriteCount > 0;
}

export function waitForPendingCloudWrites(): Promise<void> {
  if (pendingDirectWriteCount === 0) return Promise.resolve();
  return new Promise((resolve) => {
    idleWaiters.add(resolve);
  });
}

function flushIdleWaitersIfDone(): void {
  if (pendingDirectWriteCount === 0 && idleWaiters.size > 0) {
    for (const resolve of idleWaiters) {
      resolve();
    }
    idleWaiters.clear();
  }
}

export function enqueueCloudWrite(
  entityKey: string,
  task: () => Promise<void>
): Promise<void> {
  pendingDirectWriteCount += 1;
  markLocalCloudWrite();

  const prev = writeQueues.get(entityKey) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(async () => {
      markLocalCloudWrite();
      await task();
      markLocalCloudWrite();
    })
    .finally(() => {
      if (writeQueues.get(entityKey) === next) {
        writeQueues.delete(entityKey);
      }
      pendingDirectWriteCount = Math.max(0, pendingDirectWriteCount - 1);
      flushIdleWaitersIfDone();
    });

  writeQueues.set(entityKey, next);
  return next;
}

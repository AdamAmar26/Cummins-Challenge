/**
 * Offline sync queue.
 *
 * When the device is offline, mutations are stored in IndexedDB.
 * On reconnect, flushQueue() replays them against the server's
 * /sync/reconcile endpoint and removes successfully processed items.
 */

import { db } from './offlineDb'
import { api } from './api'
import type { SyncQueueItem } from '../types'

function uuidv4(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export async function enqueue(
  operation: SyncQueueItem['operation'],
  payload: Record<string, unknown>,
): Promise<string> {
  const local_id = uuidv4()
  await db.syncQueue.add({
    operation,
    payload,
    client_timestamp: new Date().toISOString(),
    local_id,
    retry_count: 0,
  })
  return local_id
}

export async function flushQueue(deviceId: string = 'web-client'): Promise<{
  processed: number
  conflicts: number
}> {
  const items = await db.syncQueue.toArray()
  if (items.length === 0) return { processed: 0, conflicts: 0 }

  const mutations = items.map((item) => ({
    operation: item.operation,
    payload: item.payload,
    client_timestamp: item.client_timestamp,
    local_id: item.local_id,
  }))

  try {
    const result = await api.post('/sync/reconcile', {
      mutations,
      device_id: deviceId,
    }, { timeout: 300_000 }) // sync triggers full AI pipeline — same budget as /workflow/run
    const data = result.data

    // Items that the server processed successfully (created / merged / updated / evidence_merged)
    const successIds = new Set(
      ((data.results ?? []) as { local_id: string }[]).map((r) => r.local_id)
    )

    // Items the server rejected with SERVER_NEWER mean the server already has the data
    // (this happens when a previous sync timed out client-side but the backend finished
    // processing it anyway). These are safe to clear — no data was lost.
    const serverNewerIds = new Set(
      ((data.conflict_details ?? []) as { local_id: string; reason: string }[])
        .filter((c) => c.reason === 'SERVER_NEWER')
        .map((c) => c.local_id)
    )

    const toDelete = items
      .filter((item) => successIds.has(item.local_id) || serverNewerIds.has(item.local_id))
      .map((item) => item.id!)

    if (toDelete.length > 0) {
      await db.syncQueue.bulkDelete(toDelete)
    }

    return { processed: data.processed, conflicts: data.conflicts }
  } catch {
    // Network still down or server error — leave queue intact for next attempt
    return { processed: 0, conflicts: 0 }
  }
}

export async function queueLength(): Promise<number> {
  return db.syncQueue.count()
}

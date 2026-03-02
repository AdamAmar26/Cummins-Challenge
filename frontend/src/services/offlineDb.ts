import Dexie, { type Table } from 'dexie'
import type { LocalTicket, SyncQueueItem } from '../types'

export interface CachedTriageResult {
  id?: number
  ticket_id: string
  result: Record<string, unknown>
  cached_at: string
}

class AppDB extends Dexie {
  tickets!: Table<LocalTicket>
  syncQueue!: Table<SyncQueueItem>
  triageCache!: Table<CachedTriageResult>

  constructor() {
    super('CumminsFieldDB')
    this.version(1).stores({
      tickets: '++id, ticket_id, status, synced, created_at',
      syncQueue: '++id, operation, client_timestamp, local_id',
      triageCache: '++id, ticket_id, cached_at',
    })
  }
}

export const db = new AppDB()

import { MongoClient, type Db } from 'mongodb'

export type Monitor = {
  id: string
  name: string
  url: string
  interval_seconds: number
  timeout_seconds: number
  expected_status: number
  keyword: string | null
  enabled: number
  status: 'pending' | 'up' | 'down'
  last_status_code: number | null
  last_latency_ms: number | null
  last_checked_at: Date | null
  last_error: string | null
  created_at: Date
}

export type Settings = {
  webhook_url?: string
  webhook_token?: string
  notify_down?: string
  notify_recovery?: string
}

type SettingsDocument = Settings & {
  _id: string
}

let connection: Promise<Db> | undefined

export function db() {
  if (!connection) {
    const config = useRuntimeConfig()
    const uri = String(config.mongoUri || process.env.NUXT_MONGO_URI || process.env.MONGODB_URI || '')
    if (!uri) throw createError({ statusCode: 503, statusMessage: '请先配置 NUXT_MONGO_URI' })
    const databaseName = String(config.databaseName || 'status_watch')
    const globalState = globalThis as typeof globalThis & { __statusWatchMongoClient?: MongoClient }
    const client = globalState.__statusWatchMongoClient ||= new MongoClient(uri, { maxPoolSize: 5, minPoolSize: 0, maxIdleTimeMS: 60_000, serverSelectionTimeoutMS: 8_000 })
    connection = client.connect().then(async connected => {
      const database = connected.db(databaseName)
      await Promise.all([
        database.collection('checks').createIndex({ monitor_id: 1, checked_at: -1 }),
        database.collection('checks').createIndex({ checked_at: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }),
        database.collection('events').createIndex({ created_at: -1 }),
        database.collection('events').createIndex({ created_at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }),
        database.collection('monitors').createIndex({ enabled: 1 }),
      ])
      return database
    }).catch(error => { connection = undefined; throw error })
  }
  return connection
}

export async function getSettings(): Promise<Settings> {
  const database = await db()
  const document = await database.collection<SettingsDocument>('settings').findOne({ _id: 'global' })
  if (!document) return {}
  const { webhook_url, webhook_token, notify_down, notify_recovery } = document
  return { webhook_url, webhook_token, notify_down, notify_recovery }
}

export async function saveSettings(values: Record<string, string>) {
  const database = await db()
  await database.collection<SettingsDocument>('settings').updateOne({ _id: 'global' }, { $set: values }, { upsert: true })
}

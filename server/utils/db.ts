import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'

export type Monitor = {
  id: string; name: string; url: string; interval_seconds: number; timeout_seconds: number
  expected_status: number; keyword: string | null; enabled: number
  status: 'pending' | 'up' | 'down'; last_status_code: number | null
  last_latency_ms: number | null; last_checked_at: Date | null
  last_error: string | null; created_at: Date
}
export type Settings = { webhook_url?: string; webhook_token?: string; notify_down?: string; notify_recovery?: string }
export type CheckResult = { status: 'up' | 'down'; statusCode: number | null; latency: number; error: string | null; checkedAt: Date }
type MonitorRow = Omit<Monitor, 'created_at' | 'last_checked_at'> & { created_at: string; last_checked_at: string | null }

let connection: Database.Database | undefined

export function db() {
  if (connection) return connection
  const config = useRuntimeConfig()
  const filename = resolve(String(config.databasePath || '.data/status-watch.sqlite'))
  mkdirSync(dirname(filename), { recursive: true })
  connection = new Database(filename)
  connection.pragma('journal_mode = WAL')
  connection.pragma('foreign_keys = ON')
  connection.pragma('busy_timeout = 5000')
  connection.exec([
    'CREATE TABLE IF NOT EXISTS monitors (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, interval_seconds INTEGER NOT NULL, timeout_seconds INTEGER NOT NULL, expected_status INTEGER NOT NULL, keyword TEXT, enabled INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT \'pending\', last_status_code INTEGER, last_latency_ms INTEGER, last_checked_at TEXT, last_error TEXT, created_at TEXT NOT NULL);',
    'CREATE TABLE IF NOT EXISTS checks (id INTEGER PRIMARY KEY AUTOINCREMENT, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE, status TEXT NOT NULL, status_code INTEGER, latency_ms INTEGER NOT NULL, error TEXT, checked_at TEXT NOT NULL);',
    'CREATE INDEX IF NOT EXISTS checks_monitor_checked ON checks(monitor_id, checked_at DESC);',
    'CREATE INDEX IF NOT EXISTS monitors_enabled ON monitors(enabled);',
    'CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, monitor_id TEXT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE, type TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL);',
    'CREATE INDEX IF NOT EXISTS events_created ON events(created_at DESC);',
    'CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), webhook_url TEXT, webhook_token TEXT, notify_down TEXT, notify_recovery TEXT);',
  ].join('\n'))
  connection.prepare("DELETE FROM checks WHERE checked_at < datetime('now', '-30 days')").run()
  connection.prepare("DELETE FROM events WHERE created_at < datetime('now', '-90 days')").run()
  return connection
}

function mapMonitor(row: MonitorRow): Monitor {
  return { ...row, created_at: new Date(row.created_at), last_checked_at: row.last_checked_at ? new Date(row.last_checked_at) : null }
}
export function getMonitors() { return (db().prepare('SELECT * FROM monitors ORDER BY created_at DESC').all() as MonitorRow[]).map(mapMonitor) }
export function getMonitor(id: string) {
  const row = db().prepare('SELECT * FROM monitors WHERE id = ?').get(id) as MonitorRow | undefined
  return row ? mapMonitor(row) : null
}
export function getEnabledMonitors() { return (db().prepare('SELECT * FROM monitors WHERE enabled = 1').all() as MonitorRow[]).map(mapMonitor) }
export function addMonitor(monitor: Pick<Monitor, 'id' | 'name' | 'url' | 'interval_seconds' | 'timeout_seconds' | 'expected_status' | 'keyword'>) {
  db().prepare('INSERT INTO monitors (id, name, url, interval_seconds, timeout_seconds, expected_status, keyword, enabled, status, created_at) VALUES (@id, @name, @url, @interval_seconds, @timeout_seconds, @expected_status, @keyword, 1, \'pending\', @created_at)')
    .run({ ...monitor, created_at: new Date().toISOString() })
}
export function setMonitorEnabled(id: string, enabled: boolean) { return db().prepare('UPDATE monitors SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id).changes > 0 }
export function deleteMonitor(id: string) { return db().prepare('DELETE FROM monitors WHERE id = ?').run(id).changes > 0 }
export function getMonitorHistory(id: string) { return db().prepare('SELECT status, latency_ms, checked_at FROM checks WHERE monitor_id = ? ORDER BY checked_at DESC LIMIT 24').all(id) }
export function getEvents() {
  return db().prepare('SELECT events.type, events.message, events.created_at, monitors.name, monitors.url FROM events JOIN monitors ON monitors.id = events.monitor_id ORDER BY events.created_at DESC LIMIT 50').all()
}
export function recordCheck(monitor: Monitor, result: CheckResult) {
  const database = db()
  const transition = monitor.status !== result.status && monitor.status !== 'pending'
    ? { type: result.status === 'up' ? 'recovery' as const : 'down' as const,
        message: result.status === 'up' ? '服务恢复正常，响应时间 ' + result.latency + 'ms' : result.error || '站点无法访问' }
    : null
  database.transaction(() => {
    database.prepare('UPDATE monitors SET status = ?, last_status_code = ?, last_latency_ms = ?, last_checked_at = ?, last_error = ? WHERE id = ?').run(result.status, result.statusCode, result.latency, result.checkedAt.toISOString(), result.error, monitor.id)
    database.prepare('INSERT INTO checks (monitor_id, status, status_code, latency_ms, error, checked_at) VALUES (?, ?, ?, ?, ?, ?)').run(monitor.id, result.status, result.statusCode, result.latency, result.error, result.checkedAt.toISOString())
    if (transition) database.prepare('INSERT INTO events (monitor_id, type, message, created_at) VALUES (?, ?, ?, ?)').run(monitor.id, transition.type, transition.message, result.checkedAt.toISOString())
    database.prepare("DELETE FROM checks WHERE checked_at < datetime('now', '-30 days')").run()
    database.prepare("DELETE FROM events WHERE created_at < datetime('now', '-90 days')").run()
  })()
  return transition
}
export function getSettings(): Settings {
  return (db().prepare('SELECT webhook_url, webhook_token, notify_down, notify_recovery FROM settings WHERE id = 1').get() as Settings | undefined) || {}
}
export function saveSettings(values: Settings) {
  db().prepare('INSERT INTO settings (id, webhook_url, webhook_token, notify_down, notify_recovery) VALUES (1, @webhook_url, @webhook_token, @notify_down, @notify_recovery) ON CONFLICT(id) DO UPDATE SET webhook_url = excluded.webhook_url, webhook_token = excluded.webhook_token, notify_down = excluded.notify_down, notify_recovery = excluded.notify_recovery').run(values)
}

import { db, type Monitor } from './db'
import { sendNotification } from './notify'

async function containsKeyword(response: Response, keyword: string, maxBytes = 1024 * 1024) {
  const reader = response.body?.getReader()
  if (!reader) return false
  const decoder = new TextDecoder()
  let inspected = ''
  let bytesRead = 0
  try {
    while (bytesRead < maxBytes) {
      const { done, value } = await reader.read()
      if (done) break
      bytesRead += value.byteLength
      inspected += decoder.decode(value, { stream: true })
      if (inspected.includes(keyword)) return true
      inspected = inspected.slice(-Math.max(0, keyword.length - 1))
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  return false
}

export async function checkMonitor(monitor: Monitor, notify = true) {
  const started = Date.now()
  let statusCode: number | null = null
  let error: string | null = null
  let nextStatus: 'up' | 'down' = 'down'
  try {
    const response = await fetch(monitor.url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'user-agent': 'StatusWatch/1.0 (+website availability monitor)' },
      signal: AbortSignal.timeout(monitor.timeout_seconds * 1000),
    })
    statusCode = response.status
    const statusMatches = statusCode === monitor.expected_status
    const keywordMatches = statusMatches && (!monitor.keyword || await containsKeyword(response, monitor.keyword))
    nextStatus = statusMatches && keywordMatches ? 'up' : 'down'
    if (!statusMatches) error = `HTTP ${statusCode}（期望 ${monitor.expected_status}）`
    else if (!keywordMatches) error = `响应前 1 MB 中未找到关键词“${monitor.keyword}”`
  } catch (cause) {
    error = cause instanceof Error ? (cause.name === 'TimeoutError' || cause.name === 'AbortError' ? `请求超时（${monitor.timeout_seconds}s）` : cause.message) : '请求失败'
  }
  const latency = Date.now() - started
  const now = new Date()
  const database = await db()
  const previous = monitor.status
  await database.collection<Monitor>('monitors').updateOne({ id: monitor.id }, { $set: { status: nextStatus, last_status_code: statusCode, last_latency_ms: latency, last_checked_at: now, last_error: error } })
  await database.collection('checks').insertOne({ monitor_id: monitor.id, status: nextStatus, status_code: statusCode, latency_ms: latency, error, checked_at: now })
  if (previous !== nextStatus && previous !== 'pending') {
    const type = nextStatus === 'up' ? 'recovery' : 'down'
    const message = nextStatus === 'up' ? `服务恢复正常，响应时间 ${latency}ms` : error || '站点无法访问'
    await database.collection('events').insertOne({ monitor_id: monitor.id, type, message, created_at: now })
    if (notify) {
      try { await sendNotification(monitor, type, message) }
      catch (cause) { console.error('[status-watch] notification failed:', cause) }
    }
  }
  return { status: nextStatus, statusCode, latency, error, checkedAt: now }
}

import { getSettings } from './db'

export async function sendNotification(monitor: { name: string; url: string }, type: 'down' | 'recovery' | 'test', detail: string) {
  const settings = await getSettings()
  if (!settings.webhook_url) return
  if (type === 'down' && settings.notify_down === 'false') return
  if (type === 'recovery' && settings.notify_recovery === 'false') return
  const title = type === 'recovery' ? `✅ ${monitor.name} 已恢复` : type === 'test' ? '🔔 Status Watch 通知测试' : `🔴 ${monitor.name} 发生故障`
  const payload = {
    title,
    status: type === 'recovery' ? 'up' : type === 'test' ? 'test' : 'down',
    monitor: monitor.name,
    url: monitor.url,
    detail,
    time: new Date().toISOString(),
    text: `${title}\n${monitor.url}\n${detail}`,
  }
  const response = await fetch(settings.webhook_url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(settings.webhook_token ? { authorization: `Bearer ${settings.webhook_token}` } : {}) },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`Webhook 响应 ${response.status}`)
}

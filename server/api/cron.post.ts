import { db, type Monitor } from '../utils/db'
import { checkMonitor } from '../utils/check'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const secret = String(config.cronSecret || process.env.CRON_SECRET || '')
  if (!secret) throw createError({ statusCode: 503, statusMessage: '请先配置 CRON_SECRET' })
  const authorization = getHeader(event, 'authorization') || ''
  if (authorization !== `Bearer ${secret}`) throw createError({ statusCode: 401, statusMessage: '无权触发监控任务' })

  const monitors = await (await db()).collection<Monitor>('monitors').find({ enabled: 1 }).toArray()
  const now = Date.now()
  const due = monitors.filter(monitor => !monitor.last_checked_at || now - new Date(monitor.last_checked_at).getTime() >= monitor.interval_seconds * 1000)
  const results = await Promise.allSettled(due.map(monitor => checkMonitor(monitor)))
  const failed = results.filter(result => result.status === 'rejected').length
  return { checked: results.length - failed, failed, skipped: monitors.length - due.length, time: new Date().toISOString() }
})

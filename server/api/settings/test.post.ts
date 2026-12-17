import { getSettings } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'
import { sendNotification } from '../../utils/notify'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  if (!(await getSettings()).webhook_url) throw createError({ statusCode: 400, statusMessage: '请先填写 Webhook 地址' })
  try { await sendNotification({ name: '测试站点', url: 'https://example.com' }, 'test', '这是一条 Status Watch 通知测试消息') }
  catch (cause) { throw createError({ statusCode: 502, statusMessage: cause instanceof Error ? cause.message : '通知发送失败' }) }
  return { ok: true }
})
